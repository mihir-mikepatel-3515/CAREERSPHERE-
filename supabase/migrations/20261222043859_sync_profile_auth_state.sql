begin;

create or replace function public.sync_profile_auth_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = coalesce(new.email, ''),
      email_verified = new.email_confirmed_at is not null,
      updated_at = timezone('utc', now())
  where id = new.id
    and (
      email is distinct from coalesce(new.email, '')
      or email_verified is distinct from (new.email_confirmed_at is not null)
    );

  return new;
end;
$$;

revoke all on function public.sync_profile_auth_state() from public, anon, authenticated;

drop trigger if exists sync_profile_auth_state on auth.users;
create trigger sync_profile_auth_state
  after update of email, email_confirmed_at on auth.users
  for each row
  when (
    old.email is distinct from new.email
    or old.email_confirmed_at is distinct from new.email_confirmed_at
  )
  execute function public.sync_profile_auth_state();

update public.profiles as profile
set email = coalesce(auth_user.email, ''),
    email_verified = auth_user.email_confirmed_at is not null,
    updated_at = timezone('utc', now())
from auth.users as auth_user
where auth_user.id = profile.id
  and (
    profile.email is distinct from coalesce(auth_user.email, '')
    or profile.email_verified is distinct from (auth_user.email_confirmed_at is not null)
  );

commit;