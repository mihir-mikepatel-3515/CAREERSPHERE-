-- Protect browser profile saves with the server's row revision, including
-- concurrent writers that update user_data through other existing routes.
create or replace function public.advance_profile_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;

create trigger advance_profile_revision
before update on public.user_data
for each row when (new.data_key like 'careersphere-profile-%')
execute function public.advance_profile_revision();
