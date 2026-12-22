-- CareerSphere Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this in your Supabase Dashboard -> SQL Editor when ready to store profile & app records in PostgreSQL.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  mobile text not null default '',
  role text not null default 'member' check (role in ('member', 'admin')),
  email_verified boolean not null default false,
  ai_preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles
  add column if not exists ai_preferences jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;

-- Prevent clients from modifying their own role column directly.
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '')
      is distinct from 'service_role'
      and new.role is distinct from old.role then
    raise exception 'Role changes require server administrator privileges.';
  end if;
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_role on public.profiles;
create trigger trg_profiles_protect_role
  before update on public.profiles
  for each row
  execute function public.prevent_role_self_escalation();

-- Automatically provision a member profile row on new Supabase Auth signups.
-- Role defaults to 'member' unless securely set in raw_app_meta_data on the server.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_role text;
begin
  assigned_role := case
    when (new.raw_app_meta_data ->> 'role') = 'admin' then 'admin'
    else 'member'
  end;

  insert into public.profiles (id, email, full_name, mobile, role, email_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'mobile', ''),
    assigned_role,
    new.email_confirmed_at is not null
  )
  on conflict (id) do update
    set email = excluded.email,
        email_verified = excluded.email_verified,
        updated_at = timezone('utc', now());

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

create or replace function public.sync_profile_auth_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = coalesce(new.email, ''),
      email_verified = new.email_confirmed_at is not null,
      updated_at = timezone('utc', now())
  where id = new.id
    and (
      email is distinct from coalesce(new.email, '')
      or email_verified is distinct from (new.email_confirmed_at is not null)
    );

  return new;
end;
$$;

revoke all on function public.sync_profile_auth_state() from public, anon, authenticated;

drop trigger if exists sync_profile_auth_state on auth.users;
create trigger sync_profile_auth_state
  after update of email, email_confirmed_at on auth.users
  for each row
  when (
    old.email is distinct from new.email
    or old.email_confirmed_at is distinct from new.email_confirmed_at
  )
  execute function public.sync_profile_auth_state();

update public.profiles as profile
set email = coalesce(auth_user.email, ''),
    email_verified = auth_user.email_confirmed_at is not null,
    updated_at = timezone('utc', now())
from auth.users as auth_user
where auth_user.id = profile.id
  and (
    profile.email is distinct from coalesce(auth_user.email, '')
    or profile.email_verified is distinct from (auth_user.email_confirmed_at is not null)
  );

-- RLS Policies for public.profiles
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'member')
  );

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'member') = 'admin'
  );

-- Flexible per-user feature data while the app's domain tables are migrated.
-- Each row is still isolated by its authenticated owner through RLS.
create table if not exists public.user_data (
  user_id uuid not null references auth.users (id) on delete cascade,
  data_key text not null check (char_length(data_key) between 1 and 200),
  data jsonb not null default 'null'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, data_key)
);

alter table public.user_data enable row level security;

drop policy if exists "Users can manage their own feature data" on public.user_data;
create policy "Users can manage their own feature data"
  on public.user_data
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admins can view feature data" on public.user_data;
create policy "Admins can view feature data"
  on public.user_data
  for select
  to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'member') = 'admin');

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
-- CareerSphere job marketplace schema. Safe to apply more than once.
create extension if not exists pg_trgm with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_name text not null,
  external_id text not null,
  title text not null,
  company text not null,
  company_logo text,
  city text,
  state text,
  country text,
  location_text text,
  remote boolean not null default false,
  job_type text not null default 'full-time'
    check (job_type in ('full-time', 'part-time', 'contract', 'freelance', 'internship')),
  category text,
  skills text[] not null default '{}',
  snippet text not null default '' check (char_length(snippet) <= 600),
  salary_min numeric(14, 2),
  salary_max numeric(14, 2),
  currency text,
  posted_at timestamptz not null default now(),
  expires_at timestamptz,
  source_url text,
  dedupe_key text not null,
  status text not null default 'active' check (status in ('active', 'expired', 'hidden')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector not null default ''::tsvector,
  constraint jobs_source_external_id_key unique (source, external_id),
  constraint jobs_salary_range_check check (
    salary_min is null or salary_max is null or salary_max >= salary_min
  )
);

alter table public.jobs add column if not exists search tsvector not null default ''::tsvector;

-- Replace older generated columns: array_to_string is not immutable on PostgreSQL.
do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_attribute
    where attrelid = 'public.jobs'::regclass
      and attname = 'search'
      and attgenerated <> ''
      and not attisdropped
  ) then
    alter table public.jobs drop column search;
    alter table public.jobs add column search tsvector not null default ''::tsvector;
  end if;
end;
$$;

create or replace function public.refresh_job_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search :=
    setweight(to_tsvector('english'::regconfig, coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(new.company, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, array_to_string(coalesce(new.skills, '{}'::text[]), ' ')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(new.category, '')), 'C');
  return new;
end;
$$;

drop trigger if exists jobs_refresh_search_vector on public.jobs;
create trigger jobs_refresh_search_vector
  before insert or update of title, company, skills, category on public.jobs
  for each row execute function public.refresh_job_search_vector();

-- Rebuild vectors after converting an older generated column.
update public.jobs set title = title;

create index if not exists jobs_search_gin_idx on public.jobs using gin (search);
create index if not exists jobs_skills_gin_idx on public.jobs using gin (skills);
create index if not exists jobs_status_posted_id_idx on public.jobs (status, posted_at desc, id);
create index if not exists jobs_country_idx on public.jobs (country);
create index if not exists jobs_category_idx on public.jobs (category);
create index if not exists jobs_job_type_idx on public.jobs (job_type);
create index if not exists jobs_remote_idx on public.jobs (remote);
create index if not exists jobs_dedupe_key_idx on public.jobs (dedupe_key);
create index if not exists jobs_city_trgm_idx on public.jobs using gin (lower(coalesce(city, '')) extensions.gin_trgm_ops);
create index if not exists jobs_location_text_trgm_idx on public.jobs using gin (lower(coalesce(location_text, '')) extensions.gin_trgm_ops);

alter table public.jobs enable row level security;
revoke all on table public.jobs from anon, authenticated;
grant select on table public.jobs to anon, authenticated;
grant all on table public.jobs to service_role;
drop policy if exists "Anyone can read active jobs" on public.jobs;
create policy "Anyone can read active jobs"
  on public.jobs for select to anon, authenticated
  using (status = 'active');

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  job_snapshot jsonb not null,
  resume_id text,
  resume_file_path text,
  cover_letter text,
  status text not null default 'applied'
    check (status in ('applied', 'interview', 'rejected', 'offer', 'withdrawn')),
  applied_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_user_job_key unique (user_id, job_id),
  constraint applications_snapshot_shape_check check (
    jsonb_typeof(job_snapshot) = 'object'
    and job_snapshot ? 'title'
    and job_snapshot ? 'company'
    and job_snapshot ? 'location'
    and job_snapshot ? 'source_name'
    and job_snapshot ? 'source_url'
  )
);
create index if not exists applications_user_applied_idx on public.applications (user_id, applied_at desc, id);
create index if not exists applications_job_idx on public.applications (job_id);
alter table public.applications enable row level security;
revoke all on table public.applications from anon, authenticated;
grant select, insert, update on table public.applications to authenticated;
grant all on table public.applications to service_role;
drop policy if exists "Users can read own applications" on public.applications;
create policy "Users can read own applications"
  on public.applications for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "Admins can read all applications" on public.applications;
create policy "Admins can read all applications"
  on public.applications for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');
drop policy if exists "Users can create own applications" on public.applications;
create policy "Users can create own applications"
  on public.applications for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users can update own applications" on public.applications;
create policy "Users can update own applications"
  on public.applications for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.saved_jobs (
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create index if not exists saved_jobs_job_idx on public.saved_jobs (job_id);
alter table public.saved_jobs enable row level security;
revoke all on table public.saved_jobs from anon, authenticated;
grant select, insert, update, delete on table public.saved_jobs to authenticated;
grant all on table public.saved_jobs to service_role;
drop policy if exists "Users can manage own saved jobs" on public.saved_jobs;
create policy "Users can manage own saved jobs"
  on public.saved_jobs for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.sync_queue (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  params jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'processing', 'failed', 'complete')),
  cursor jsonb not null default '{}'::jsonb,
  attempts integer not null default 0 check (attempts >= 0),
  last_error text,
  run_after timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sync_queue_due_idx on public.sync_queue (run_after, created_at) where status = 'queued';
alter table public.sync_queue enable row level security;
revoke all on table public.sync_queue from anon, authenticated;
grant select on table public.sync_queue to authenticated;
grant all on table public.sync_queue to service_role;
drop policy if exists "Admins can read sync queue" on public.sync_queue;
create policy "Admins can read sync queue"
  on public.sync_queue for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  fetched integer not null default 0 check (fetched >= 0),
  inserted integer not null default 0 check (inserted >= 0),
  updated integer not null default 0 check (updated >= 0),
  failed integer not null default 0 check (failed >= 0),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  status text not null check (status in ('success', 'partial', 'failed')),
  error_messages text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists sync_logs_provider_created_idx on public.sync_logs (provider, created_at desc);
alter table public.sync_logs enable row level security;
revoke all on table public.sync_logs from anon, authenticated;
grant select on table public.sync_logs to authenticated;
grant all on table public.sync_logs to service_role;
drop policy if exists "Admins can read sync logs" on public.sync_logs;
create policy "Admins can read sync logs"
  on public.sync_logs for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

create table if not exists public.provider_settings (
  provider text primary key,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.provider_settings enable row level security;
revoke all on table public.provider_settings from anon, authenticated;
grant select, update on table public.provider_settings to authenticated;
grant all on table public.provider_settings to service_role;
drop policy if exists "Admins can read provider settings" on public.provider_settings;
create policy "Admins can read provider settings"
  on public.provider_settings for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');
drop policy if exists "Admins can update provider settings" on public.provider_settings;
create policy "Admins can update provider settings"
  on public.provider_settings for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

create table if not exists public.job_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);
create index if not exists job_reports_created_idx on public.job_reports (resolved, created_at desc);
create index if not exists job_reports_user_idx on public.job_reports (user_id, created_at desc);
alter table public.job_reports enable row level security;
revoke all on table public.job_reports from anon, authenticated;
grant select, insert, update on table public.job_reports to authenticated;
grant all on table public.job_reports to service_role;
drop policy if exists "Users can read own job reports" on public.job_reports;
create policy "Users can read own job reports"
  on public.job_reports for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists "Users can create own job reports" on public.job_reports;
create policy "Users can create own job reports"
  on public.job_reports for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Admins can read job reports" on public.job_reports;
create policy "Admins can read job reports"
  on public.job_reports for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');
drop policy if exists "Admins can resolve job reports" on public.job_reports;
create policy "Admins can resolve job reports"
  on public.job_reports for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

insert into public.provider_settings (provider, enabled) values
  ('adzuna', true), ('jooble', true), ('remoteok', true), ('remotive', true),
  ('arbeitnow', true), ('themuse', true), ('weworkremotely', true),
  ('rss', true), ('freelancer', true), ('upwork', true), ('naukri', true)
on conflict (provider) do nothing;
-- Claim due sync units atomically across concurrent cron invocations.
create or replace function public.claim_sync_queue(p_limit integer default 4)
returns setof public.sync_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with due as (
    select q.id
    from public.sync_queue as q
    where (q.status = 'queued' and q.run_after <= now())
       or (q.status = 'processing' and q.updated_at < now() - interval '3 minutes')
    order by q.run_after asc, q.created_at asc
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 4), 10))
  )
  update public.sync_queue as q
  set status = 'processing', attempts = q.attempts + 1, updated_at = now()
  from due
  where q.id = due.id
  returning q.*;
end;
$$;

revoke all on function public.claim_sync_queue(integer) from public, anon, authenticated;
grant execute on function public.claim_sync_queue(integer) to service_role;
-- Query-time cross-source dedupe and keyset job search. Safe to apply repeatedly.
create or replace function public.search_jobs(
  p_q text default null,
  p_location text default null,
  p_remote boolean default null,
  p_job_type text default null,
  p_category text default null,
  p_source text default null,
  p_days integer default null,
  p_skills text[] default '{}'::text[],
  p_salary_min numeric default null,
  p_salary_max numeric default null,
  p_sort text default 'newest',
  p_cursor jsonb default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_total bigint := 0;
  v_estimated bigint := 0;
  v_page jsonb := '[]'::jsonb;
  v_jobs jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next jsonb := null;
  v_has_filters boolean;
begin
  if p_sort not in ('newest', 'relevance', 'salary') then
    raise exception 'Invalid job sort';
  end if;
  if p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid job page size';
  end if;

  v_has_filters := coalesce(nullif(btrim(p_q), '') is not null, false)
    or coalesce(nullif(btrim(p_location), '') is not null, false)
    or p_remote is not null or p_job_type is not null or p_category is not null
    or p_source is not null or p_days is not null
    or cardinality(coalesce(p_skills, '{}'::text[])) > 0
    or p_salary_min is not null or p_salary_max is not null;

  if v_has_filters then
    with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then 0::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active'
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%' or
        extensions.similarity(lower(coalesce(j.city, '')), lower(btrim(p_location))) > 0.15 or
        extensions.similarity(lower(coalesce(j.location_text, '')), lower(btrim(p_location))) > 0.15)
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or j.skills && p_skills)
      and (p_salary_min is null or coalesce(j.salary_max, j.salary_min, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(j.salary_min, j.salary_max, 0) <= p_salary_max)
  ), deduplicated as (
    select * from matched where duplicate_rank = 1
  )
    select count(*) into v_total from deduplicated;
    v_estimated := v_total;
  else
    select greatest(0, reltuples::bigint) into v_estimated
    from pg_class where oid = 'public.jobs'::regclass;
    v_total := v_estimated;
  end if;

  with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then 0::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active'
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%' or
        extensions.similarity(lower(coalesce(j.city, '')), lower(btrim(p_location))) > 0.15 or
        extensions.similarity(lower(coalesce(j.location_text, '')), lower(btrim(p_location))) > 0.15)
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or j.skills && p_skills)
      and (p_salary_min is null or coalesce(j.salary_max, j.salary_min, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(j.salary_min, j.salary_max, 0) <= p_salary_max)
  ), deduplicated as (
    select * from matched where duplicate_rank = 1
  ), after_cursor as (
    select * from deduplicated d
    where p_cursor is null or
      (p_sort = 'newest' and (d.posted_at, d.id) < ((p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid)) or
      (p_sort = 'salary' and (d.salary_score, d.posted_at, d.id) < ((p_cursor ->> 'salary')::numeric, (p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid)) or
      (p_sort = 'relevance' and (d.relevance_score, d.posted_at, d.id) < ((p_cursor ->> 'relevance')::real, (p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid))
  ), ordered as (
    select * from after_cursor
    order by
      case when p_sort = 'salary' then salary_score end desc,
      case when p_sort = 'relevance' then relevance_score end desc,
      posted_at desc, id desc
    limit p_limit + 1
  )
  select coalesce(jsonb_agg(to_jsonb(ordered)), '[]'::jsonb)
    into v_page from ordered;

  v_has_more := jsonb_array_length(v_page) > p_limit;
  if v_has_more then
    v_page := (select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb)
      from jsonb_array_elements(v_page) with ordinality where ordinality <= p_limit);
    v_next := jsonb_build_object(
      'postedAt', v_page -> (p_limit - 1) ->> 'posted_at',
      'id', v_page -> (p_limit - 1) ->> 'id',
      'salary', v_page -> (p_limit - 1) ->> 'salary_score',
      'relevance', v_page -> (p_limit - 1) ->> 'relevance_score'
    );
  end if;

  select coalesce(jsonb_agg(value - 'relevance_score' - 'salary_score' - 'duplicate_rank' order by ordinality), '[]'::jsonb)
    into v_jobs from jsonb_array_elements(v_page) with ordinality;

  return jsonb_build_object(
    'jobs', v_jobs,
    'total', v_total,
    'estimatedTotal', v_estimated,
    'nextCursor', v_next
  );
end;
$$;

revoke all on function public.search_jobs(text, text, boolean, text, text, text, integer, text[], numeric, numeric, text, jsonb, integer) from public;
grant execute on function public.search_jobs(text, text, boolean, text, text, text, integer, text[], numeric, numeric, text, jsonb, integer) to anon, authenticated;
-- Persistent admin-managed job categories. Safe to apply repeatedly.
create table if not exists public.job_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.job_categories enable row level security;
revoke all on table public.job_categories from anon, authenticated;
grant select, insert, update, delete on table public.job_categories to authenticated;
grant all on table public.job_categories to service_role;
drop policy if exists "Admins can manage job categories" on public.job_categories;
create policy "Admins can manage job categories"
  on public.job_categories for all to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

insert into public.job_categories (name) values
  ('IT & Software'), ('Engineering'), ('Pharmaceutical'), ('Manufacturing'),
  ('Banking & Finance'), ('Customer Service'), ('Sales & Marketing'),
  ('Healthcare'), ('Education'), ('Hospitality'),
  ('Logistics & Transportation'), ('Other')
on conflict (name) do nothing;
-- Private candidate resumes and tracker notes. Safe to apply repeatedly.
alter table public.applications add column if not exists notes text not null default '';
alter table public.applications add column if not exists interview_at timestamptz;
alter table public.applications add column if not exists cover_letter_id text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-resumes',
  'candidate-resumes',
  false,
  5242880,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Candidate can read own resumes" on storage.objects;
create policy "Candidate can read own resumes"
  on storage.objects for select to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can upload own resumes" on storage.objects;
create policy "Candidate can upload own resumes"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can update own resumes" on storage.objects;
create policy "Candidate can update own resumes"
  on storage.objects for update to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Candidate can delete own resumes" on storage.objects;
create policy "Candidate can delete own resumes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'candidate-resumes' and (storage.foldername(name))[1] = auth.uid()::text);
-- Atomic, shared API rate limits. Request identities are SHA-256 hashes only.
create table if not exists public.api_rate_limits (
  key_hash text primary key check (char_length(key_hash) = 64),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create index if not exists api_rate_limits_updated_idx on public.api_rate_limits (updated_at);
alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;
grant all on table public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window_start timestamptz;
  v_request_count integer;
begin
  if p_key_hash is null or char_length(p_key_hash) <> 64
    or p_limit < 1 or p_limit > 10000
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into public.api_rate_limits as current_limit (key_hash, window_start, request_count, updated_at)
  values (p_key_hash, v_now, 1, v_now)
  on conflict (key_hash) do update set
    window_start = case
      when current_limit.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then v_now
      else current_limit.window_start
    end,
    request_count = case
      when current_limit.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then 1
      else current_limit.request_count + 1
    end,
    updated_at = v_now
  returning current_limit.window_start, current_limit.request_count
    into v_window_start, v_request_count;

  return query select
    v_request_count <= p_limit,
    case when p_limit > v_request_count then p_limit - v_request_count else 0 end,
    v_window_start + pg_catalog.make_interval(secs => p_window_seconds);
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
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
