create table public.contact_settings (
  id boolean primary key default true check(id),
  site_name text not null check(char_length(site_name) between 1 and 80),
  support_email text not null check(char_length(support_email) <= 254),
  introduction text not null default '' check(char_length(introduction) <= 600)
);
alter table public.contact_settings enable row level security;
revoke all on public.contact_settings from public, anon, authenticated;
grant select, insert, update on public.contact_settings to service_role;
create function public.log_contact_settings() returns trigger language plpgsql set search_path='' as $$
begin
  insert into public.operations_log(action,target) values ('Contact settings updated','contact');
  return new;
end;
$$;
create trigger contact_changes after insert or update on public.contact_settings
for each row execute function public.log_contact_settings();
