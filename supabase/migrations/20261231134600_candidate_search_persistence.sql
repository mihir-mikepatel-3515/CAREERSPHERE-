alter table public.saved_searches add column search_mode text not null default 'catalog'
  check (search_mode in ('catalog','candidate'));
alter table public.saved_searches add constraint saved_candidate_search_no_legacy_alert
  check (search_mode<>'candidate' or not enabled);

create table public.job_search_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  search_key text not null,
  filters jsonb not null check (jsonb_typeof(filters)='object' and octet_length(filters::text)<=3072),
  searched_at timestamptz not null default now(),
  primary key(user_id,search_key)
);
create index job_search_history_recent on public.job_search_history(user_id,searched_at desc,search_key);
alter table public.job_search_history enable row level security;
revoke all on public.job_search_history from public,anon,authenticated;
grant select,delete on public.job_search_history to authenticated;
create policy own_job_search_history_select on public.job_search_history for select to authenticated
  using ((select auth.uid())=user_id);
create policy own_job_search_history_delete on public.job_search_history for delete to authenticated
  using ((select auth.uid())=user_id);

create function public.record_job_search(p_filters jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null or p_filters is null or jsonb_typeof(p_filters)<>'object'
    or octet_length(p_filters::text)>3072 or p_filters ?| array['userLat','userLon','cursor','page','user_id'] then
    raise exception 'Invalid search history input' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,34600));
  insert into public.job_search_history(user_id,search_key,filters,searched_at)
    values(owner_id,md5(p_filters::text),p_filters,clock_timestamp())
    on conflict(user_id,search_key) do update set searched_at=excluded.searched_at;
  delete from public.job_search_history where user_id=owner_id and search_key in (
    select search_key from public.job_search_history where user_id=owner_id
    order by searched_at desc,search_key offset 12);
end $$;
revoke all on function public.record_job_search(jsonb) from public,anon,authenticated;
grant execute on function public.record_job_search(jsonb) to authenticated;
