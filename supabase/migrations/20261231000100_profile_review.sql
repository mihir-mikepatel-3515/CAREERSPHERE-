-- A revision protects pending edits. Compare the profile too, including manual edits.
create or replace function public.commit_profile_review(
  expected_revision uuid, next_review jsonb, expected_profile jsonb, next_profile jsonb
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  review_key text := 'careersphere-review-' || owner_id;
  profile_key text := 'careersphere-profile-' || owner_id;
  current_review jsonb;
  current_profile jsonb;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  insert into public.user_data(user_id,data_key,data) values(owner_id,review_key,'{}')
    on conflict(user_id,data_key) do nothing;
  select data into current_review from public.user_data
    where user_id=owner_id and data_key=review_key for update;
  if current_review->>'revision' is distinct from expected_revision::text then return false; end if;
  if next_profile is not null then
    if expected_profile is null then
      insert into public.user_data(user_id,data_key,data) values(owner_id,profile_key,next_profile)
        on conflict(user_id,data_key) do nothing;
      if not found then return false; end if;
    else
      select data into current_profile from public.user_data
        where user_id=owner_id and data_key=profile_key for update;
      if current_profile is distinct from expected_profile then return false; end if;
      update public.user_data set data=next_profile,updated_at=now()
        where user_id=owner_id and data_key=profile_key;
      if not found then raise exception 'Profile unavailable'; end if;
    end if;
  end if;
  update public.user_data set data=next_review,updated_at=now()
    where user_id=owner_id and data_key=review_key;
  if not found then raise exception 'Review unavailable'; end if;
  return true;
end $$;
revoke all on function public.commit_profile_review(uuid,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.commit_profile_review(uuid,jsonb,jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';
