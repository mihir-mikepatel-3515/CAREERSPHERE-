create table public.job_india_postal_codes (
  postal_code text primary key check (postal_code ~ '^[1-9][0-9]{5}$'),
  state text,
  district text,
  lat double precision check (lat between 6 and 38),
  lon double precision check (lon between 67 and 99),
  check ((lat is null) = (lon is null))
);

alter table public.job_india_postal_codes enable row level security;
revoke all on public.job_india_postal_codes from public,anon,authenticated;
grant select,insert,update on public.job_india_postal_codes to service_role;

create trigger job_recommendations_postal_changed
after insert or update or delete or truncate on public.job_india_postal_codes
for each statement execute function public.invalidate_job_recommendation_cache();
