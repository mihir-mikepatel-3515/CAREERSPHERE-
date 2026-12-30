-- Add Speech-to-Text management settings to the singleton admin contact_settings table.
alter table public.contact_settings
  add column if not exists speech_settings jsonb not null default '{}'::jsonb;
