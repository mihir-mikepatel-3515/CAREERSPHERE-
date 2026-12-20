create table public.site_revisions (
  id integer generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor uuid not null,
  published boolean not null,
  content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=65536)
);
create index site_live on public.site_revisions(id desc) where published;
alter table public.site_revisions enable row level security;
revoke all on public.site_revisions from public,anon,authenticated;
grant select,insert on public.site_revisions to service_role;
grant usage on sequence public.site_revisions_id_seq to service_role;

create function public.save_site_revision(expected integer, editor uuid, release_now boolean, document jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare revision integer;
begin
  perform pg_advisory_xact_lock(21746109);
  if expected is distinct from coalesce((select max(id) from public.site_revisions),0) then
    return null;
  end if;
  insert into public.site_revisions(actor,published,content)
    values(editor,release_now,document) returning id into revision;
  insert into public.operations_log(actor,action,target)
    values(editor,case when release_now then 'Website published' else 'Website draft saved' end,'Site revision '||revision);
  return revision;
end;
$$;
revoke all on function public.save_site_revision(integer,uuid,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.save_site_revision(integer,uuid,boolean,jsonb) to service_role;
