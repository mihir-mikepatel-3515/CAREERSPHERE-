-- Add persistent scheduler configuration column to existing provider_settings table.
alter table public.provider_settings
  add column if not exists config jsonb not null default '{}'::jsonb;
