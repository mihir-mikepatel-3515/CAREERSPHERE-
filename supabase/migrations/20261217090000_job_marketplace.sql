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
