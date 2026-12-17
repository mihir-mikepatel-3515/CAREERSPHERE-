-- Saved searches and durable daily/weekly alert delivery. Safe to apply repeatedly.
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  filters jsonb not null default '{}'::jsonb check (jsonb_typeof(filters) = 'object'),
  frequency text not null default 'weekly' check (frequency in ('daily', 'weekly')),
  enabled boolean not null default true,
  last_sent_at timestamptz,
  next_run_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_searches_user_name_key unique (user_id, name)
);
create index if not exists saved_searches_due_idx on public.saved_searches (next_run_at) where enabled;
create index if not exists saved_searches_user_created_idx on public.saved_searches (user_id, created_at desc);

alter table public.saved_searches enable row level security;
revoke all on table public.saved_searches from anon, authenticated;
grant select, insert, update, delete on table public.saved_searches to authenticated;
grant all on table public.saved_searches to service_role;
drop policy if exists "Users manage own saved searches" on public.saved_searches;
create policy "Users manage own saved searches"
  on public.saved_searches for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.job_alert_queue (
  id uuid primary key default gen_random_uuid(),
  saved_search_id uuid not null references public.saved_searches (id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'complete', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  run_after timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_alert_queue_search_schedule_key unique (saved_search_id, scheduled_for)
);
create index if not exists job_alert_queue_due_idx on public.job_alert_queue (run_after, created_at) where status = 'queued';
alter table public.job_alert_queue enable row level security;
revoke all on table public.job_alert_queue from anon, authenticated;
grant all on table public.job_alert_queue to service_role;

create or replace function public.enqueue_due_job_alerts(p_limit integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  with due as materialized (
    select s.id, s.frequency, s.next_run_at
    from public.saved_searches as s
    where s.enabled and s.next_run_at <= pg_catalog.clock_timestamp()
    order by s.next_run_at asc
    for update skip locked
    limit case when p_limit between 1 and 1000 then p_limit else 100 end
  ), queued as (
    insert into public.job_alert_queue (saved_search_id, scheduled_for)
    select due.id, due.next_run_at from due
    on conflict (saved_search_id, scheduled_for) do nothing
    returning saved_search_id
  ), rescheduled as (
  update public.saved_searches as s
  set next_run_at = (case when due.next_run_at > pg_catalog.clock_timestamp() then due.next_run_at else pg_catalog.clock_timestamp() end)
        + case when due.frequency = 'daily' then interval '1 day' else interval '7 days' end,
      updated_at = pg_catalog.clock_timestamp()
  from due where s.id = due.id
  returning s.id
  )
  select pg_catalog.count(*)::integer into v_inserted from queued;
  return v_inserted;
end;
$$;

create or replace function public.claim_due_job_alerts(p_limit integer default 20)
returns setof public.job_alert_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with due as (
    select q.id
    from public.job_alert_queue as q
    where (q.status = 'queued' and q.run_after <= pg_catalog.clock_timestamp())
       or (q.status = 'processing' and q.updated_at < pg_catalog.clock_timestamp() - interval '3 minutes')
    order by q.run_after asc, q.created_at asc
    for update skip locked
    limit case when p_limit between 1 and 100 then p_limit else 20 end
  )
  update public.job_alert_queue as q
  set status = 'processing', attempts = q.attempts + 1, updated_at = pg_catalog.clock_timestamp()
  from due where q.id = due.id
  returning q.*;
end;
$$;

revoke all on function public.enqueue_due_job_alerts(integer) from public, anon, authenticated;
revoke all on function public.claim_due_job_alerts(integer) from public, anon, authenticated;
grant execute on function public.enqueue_due_job_alerts(integer) to service_role;
grant execute on function public.claim_due_job_alerts(integer) to service_role;
grant execute on function public.search_jobs(text, text, boolean, text, text, text, integer, text[], numeric, numeric, text, jsonb, integer) to service_role;
