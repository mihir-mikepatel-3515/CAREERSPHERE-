create function public.job_requirement_translation(p_id uuid)
returns text language sql stable security invoker set search_path='' as $$
  select t.description from public.jobs j join public.job_translations t on t.job_id=j.id
  where j.id=p_id and t.state='translated' and t.source_fingerprint=md5(j.source_content::text)
$$;
revoke all on function public.job_requirement_translation(uuid) from public,anon,authenticated;
grant execute on function public.job_requirement_translation(uuid) to service_role;

create or replace function public.job_provider_verification_metrics()
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'invalidLinks',(select count(*) from public.jobs j where j.verification_status='suspicious'
      or (j.apply_url is not null and j.apply_url !~ '^https://[^/]+/[^/]+')),
    'conflicting',(select count(*) from public.jobs where verification_status='conflicting'),
    'suspicious',(select count(*) from public.jobs where verification_status='suspicious'),
    'sources',coalesce(jsonb_agg(to_jsonb(stats) order by stats.source),'[]'::jsonb))
  from (
    select j.source,count(*) filter (where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())) as active,
      count(*) filter (where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
        and j.verification_status in ('employer','government','cross-verified','admin-reviewed')) as verified_active,
      count(*) filter (where c.outcome='open') as open_checks,
      count(*) filter (where c.outcome='closed') as closed_checks,
      count(*) filter (where c.outcome='conflicting') as conflicts,
      count(*) filter (where c.outcome='unavailable') as unavailable,
      max(c.checked_at) as last_check
    from public.jobs j left join public.job_verification_checks c on c.job_id=j.id group by j.source
  ) stats;
$$;
