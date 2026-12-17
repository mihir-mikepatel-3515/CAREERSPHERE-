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
