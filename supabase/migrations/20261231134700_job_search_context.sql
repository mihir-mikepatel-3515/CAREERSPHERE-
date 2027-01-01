-- Read context and the revision-checked cache together, using the authenticated ID
-- established by the Job Board handler. A null query key disables the cache.
create function public.job_search_context(p_user_id uuid, p_postal_code text, p_query_key text)
returns jsonb language sql stable security invoker set search_path='' as $$
  with context as materialized (
    select (
      select jsonb_build_object('id',p.id,'name',p.profile_name,
        'data',case when live.updated_at>=selection.updated_at then live.data else p.profile_data end,
        'preferences',coalesce(prefs.preferences,'{}'::jsonb))
      from public.user_preferences selection
      join public.career_profiles p on p.id=selection.active_profile_id and p.user_id=selection.user_id and p.status='available'
      left join public.user_data live on live.user_id=p.user_id and live.data_key='careersphere-profile-'||p.user_id
      left join public.job_preferences prefs on prefs.user_id=p.user_id and prefs.profile_id=p.id
      where selection.user_id=p_user_id
    ) as profile, (
      select jsonb_build_object('settings',s.settings,'revision',s.revision,'updated_at',s.updated_at)
      from public.job_matching_settings s where s.singleton
    ) as config, (
      select jsonb_build_object('lat',postal.lat,'lon',postal.lon)
      from public.job_india_postal_codes postal where postal.postal_code=p_postal_code
    ) as postal
  ), keyed as (
    select *, case when profile is not null and p_query_key is not null then
      encode(sha256(convert_to(jsonb_build_array(p_query_key,profile->'id',profile->'data',
        profile->'preferences',config->'revision',postal)::text,'UTF8')),'hex')
    end as cache_key
    from context
  )
  select jsonb_build_object('profile',profile,'config',config,'postal',postal,'cacheKey',cache_key,
    'cached',case when cache_key is not null then
      public.read_job_recommendation_cache((profile->>'id')::uuid,cache_key)
    end)
  from keyed
$$;
revoke all on function public.job_search_context(uuid,text,text) from public,anon,authenticated;
grant execute on function public.job_search_context(uuid,text,text) to service_role;
