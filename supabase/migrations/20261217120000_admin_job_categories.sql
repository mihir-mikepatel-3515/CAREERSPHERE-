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
