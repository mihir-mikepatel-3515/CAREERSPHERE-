create function public.job_authorized_compatibility_profile(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'id',p.id,
    'data',case when live.updated_at>=selection.updated_at then live.data else p.profile_data end,
    'preferences',coalesce(prefs.preferences,'{}'::jsonb)
  )
  from public.job_preview_profiles qa
  join public.career_profiles p on p.id=qa.profile_id and p.status='available'
  left join public.user_preferences selection on selection.user_id=p.user_id and selection.active_profile_id=p.id
  left join public.user_data live on live.user_id=selection.user_id and live.data_key='careersphere-profile-'||p.user_id
  left join public.job_preferences prefs on prefs.user_id=p.user_id and prefs.profile_id=p.id
  where qa.profile_id=p_id
$$;
revoke all on function public.job_authorized_compatibility_profile(uuid) from public,anon,authenticated;
grant execute on function public.job_authorized_compatibility_profile(uuid) to service_role;
