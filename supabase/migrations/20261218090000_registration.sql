begin;
alter table public.profiles add column if not exists username text
  check (username ~ '^[a-z0-9_]{3,32}$' and username <> 'admin');
create unique index profiles_username_unique on public.profiles(lower(username));
-- Abort atomically on legacy collisions. Review them with the owners before retrying.
create unique index profiles_mobile_unique on public.profiles
  (regexp_replace(mobile, '[^0-9]', '', 'g')) where mobile <> '';
revoke insert, delete, update on public.profiles from public, anon, authenticated;
grant update (full_name, mobile, ai_preferences, updated_at) on public.profiles to authenticated;

create function public.capture_registration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ? 'username' then
    update public.profiles set username = lower(trim(new.raw_user_meta_data->>'username'))
      where id = new.id;
    if not found then raise exception 'Missing registration profile'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.capture_registration() from public, anon, authenticated;
-- Runs after on_auth_user_created in alphabetical order.
create trigger registration_identity after insert on auth.users
for each row execute function public.capture_registration();

create function public.registration_taken(candidate text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users where lower(email)=lower(candidate)
    or lower(raw_app_meta_data->>'demo_email')=lower(candidate));
$$;
revoke execute on function public.registration_taken(text) from public, anon, authenticated;
grant execute on function public.registration_taken(text) to service_role;
commit;
