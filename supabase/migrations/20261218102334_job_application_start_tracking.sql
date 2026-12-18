alter table public.applications
  add column if not exists started_at timestamptz;

update public.applications
set started_at = created_at
where started_at is null;

alter table public.applications
  alter column started_at set default now(),
  alter column started_at set not null,
  alter column applied_at drop default,
  alter column applied_at drop not null;

alter table public.applications
  drop constraint if exists applications_status_check;

alter table public.applications
  add constraint applications_status_check
  check (status in ('started', 'applied', 'interview', 'rejected', 'offer', 'withdrawn'));

create unique index if not exists applications_user_external_job_key
  on public.applications (user_id, (job_snapshot ->> 'external_job_id'))
  where job_id is null
    and nullif(job_snapshot ->> 'external_job_id', '') is not null;