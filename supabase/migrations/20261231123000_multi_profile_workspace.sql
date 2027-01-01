-- Multi-Profile Career Workspace System (safe, additive, idempotent)
-- One authenticated account -> multiple independent career profiles -> version snapshots

create table if not exists public.career_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_name text not null check (char_length(trim(profile_name)) between 1 and 120),
  professional_title text not null default '' check (char_length(professional_title) <= 160),
  description text not null default '' check (char_length(description) <= 1000),
  photo_path text not null default '',
  status text not null default 'available' check (status in ('available', 'archived')),
  completion_percentage integer not null default 0 check (completion_percentage between 0 and 100),
  profile_data jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_accessed_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists idx_career_profiles_user_status
  on public.career_profiles (user_id, status);

create index if not exists idx_career_profiles_user_updated
  on public.career_profiles (user_id, updated_at desc);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_profile_id uuid references public.career_profiles(id) on delete set null,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.profile_versions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.career_profiles(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  profile_snapshot jsonb not null default '{}'::jsonb,
  change_summary text not null default 'Profile snapshot',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  unique (profile_id, version_number)
);

create index if not exists idx_profile_versions_profile_version
  on public.profile_versions (profile_id, version_number desc);

-- Enable Row Level Security
alter table public.career_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.profile_versions enable row level security;

-- RLS policies: strict account ownership
drop policy if exists career_profiles_owner_all on public.career_profiles;
create policy career_profiles_owner_all on public.career_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists user_preferences_owner_all on public.user_preferences;
create policy user_preferences_owner_all on public.user_preferences
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists profile_versions_owner_all on public.profile_versions;
create policy profile_versions_owner_all on public.profile_versions
  for all
  using (
    exists (
      select 1 from public.career_profiles cp
      where cp.id = profile_versions.profile_id
        and cp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.career_profiles cp
      where cp.id = profile_versions.profile_id
        and cp.user_id = auth.uid()
    )
  );

-- Safe idempotent backfill: create one default profile for every existing user with no career_profiles row yet.
-- Never deletes or modifies existing user_data rows.
do $$
declare
  rec record;
  new_profile_id uuid;
  existing_profile jsonb;
  headline text;
begin
  for rec in
    select p.id as user_id
    from public.profiles p
    where not exists (
      select 1 from public.career_profiles cp where cp.user_id = p.id
    )
  loop
    select ud.data into existing_profile
    from public.user_data ud
    where ud.user_id = rec.user_id
      and ud.data_key = 'careersphere-profile-' || rec.user_id::text
    limit 1;

    existing_profile := coalesce(existing_profile, '{}'::jsonb);
    headline := coalesce(nullif(trim(existing_profile->>'professionalHeadline'), ''), '');

    insert into public.career_profiles (
      user_id,
      profile_name,
      professional_title,
      description,
      photo_path,
      status,
      completion_percentage,
      profile_data,
      is_default
    ) values (
      rec.user_id,
      case when headline <> '' then left(headline, 80) else 'Default Career Profile' end,
      left(headline, 160),
      'Primary career profile migrated safely from existing Master Profile.',
      coalesce(existing_profile->'personalInfo'->>'profilePhoto', ''),
      'available',
      0,
      existing_profile,
      true
    )
    returning id into new_profile_id;

    insert into public.user_preferences (user_id, active_profile_id, updated_at)
    values (rec.user_id, new_profile_id, now())
    on conflict (user_id) do update
      set active_profile_id = coalesce(public.user_preferences.active_profile_id, excluded.active_profile_id),
          updated_at = now();
  end loop;
end $$;
