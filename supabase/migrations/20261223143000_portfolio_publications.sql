-- Only the publication route may project approved fields into the public snapshot.
create table if not exists public.portfolio_publications (
  owner_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id text not null check (length(portfolio_id) between 1 and 128),
  slug text not null unique default ('site-' || gen_random_uuid()::text),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  published_at timestamptz not null default now(),
  primary key (owner_id, portfolio_id)
);
alter table public.portfolio_publications enable row level security;
revoke all on public.portfolio_publications from public, anon, authenticated;
grant select, insert, update, delete on public.portfolio_publications to service_role;
