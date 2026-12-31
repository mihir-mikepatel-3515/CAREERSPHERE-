create table public.job_recommendation_revision (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0
);
insert into public.job_recommendation_revision default values;

create table public.job_recommendation_cache (
  profile_id uuid not null references public.career_profiles(id) on delete cascade,
  query_key text not null,
  revision bigint not null,
  expires_at timestamptz not null,
  result jsonb not null check (jsonb_typeof(result) = 'array'),
  primary key (profile_id,query_key)
);
create index job_recommendation_cache_expiry_idx on public.job_recommendation_cache(expires_at);

alter table public.job_recommendation_cache enable row level security;
alter table public.job_recommendation_revision enable row level security;
revoke all on public.job_recommendation_cache,public.job_recommendation_revision from public,anon,authenticated;
grant select,insert,update,delete on public.job_recommendation_cache to service_role;
grant select,update on public.job_recommendation_revision to service_role;

create function public.invalidate_job_recommendation_cache()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.job_recommendation_revision set revision=revision+1 where singleton;
  return null;
end $$;
revoke all on function public.invalidate_job_recommendation_cache() from public,anon,authenticated;

create trigger job_recommendations_inventory_changed
after insert or update or delete or truncate on public.jobs
for each statement execute function public.invalidate_job_recommendation_cache();
create trigger job_recommendations_translation_changed
after insert or update or delete or truncate on public.job_translations
for each statement execute function public.invalidate_job_recommendation_cache();
create trigger job_recommendations_embeddings_changed
after insert or update or delete or truncate on public.job_embeddings
for each statement execute function public.invalidate_job_recommendation_cache();

create function public.read_job_recommendation_cache(p_profile uuid,p_key text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('revision',r.revision::text,'result',c.result)
  from public.job_recommendation_revision r
  left join public.job_recommendation_cache c on c.profile_id=p_profile and c.query_key=p_key
    and c.revision=r.revision and c.expires_at>now()
  where r.singleton
$$;

create function public.write_job_recommendation_cache(p_profile uuid,p_key text,p_revision bigint,p_expiry timestamptz,p_result jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if p_expiry<=now() or p_expiry>now()+interval '60 seconds' or pg_column_size(p_result)>1048576
    or not exists(select 1 from public.job_recommendation_revision where singleton and revision=p_revision) then
    return;
  end if;
  insert into public.job_recommendation_cache(profile_id,query_key,revision,expires_at,result)
  values(p_profile,p_key,p_revision,p_expiry,p_result)
  on conflict(profile_id,query_key) do update set
    revision=excluded.revision,expires_at=excluded.expires_at,result=excluded.result
    where job_recommendation_cache.revision<=excluded.revision;
  delete from public.job_recommendation_cache where ctid in (
    select ctid from public.job_recommendation_cache where expires_at<=now() order by expires_at limit 64
  );
end $$;
revoke all on function public.read_job_recommendation_cache(uuid,text),
  public.write_job_recommendation_cache(uuid,text,bigint,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.read_job_recommendation_cache(uuid,text),
  public.write_job_recommendation_cache(uuid,text,bigint,timestamptz,jsonb) to service_role;
