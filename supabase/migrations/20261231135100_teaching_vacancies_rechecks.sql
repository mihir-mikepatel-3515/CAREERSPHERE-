create or replace function public.claim_official_job_verification(p_provider text, p_job_id uuid)
returns table(job_id uuid, source text, external_id text, company text, source_url text, updated_at timestamptz, attempt_id uuid)
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(40419,5);
  if exists(select 1 from public.job_verification_checks c where c.next_check_at>now()
    and (c.outcome='processing' or c.checked_at>now()-interval '5 seconds')) then return; end if;
  return query
  with candidate as materialized (
    select j.id,j.source,j.external_id,j.company,j.source_url,j.updated_at
    from public.jobs j left join public.job_verification_checks c on c.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and (j.verification_status in ('pending','employer','government') or
        (j.verification_status='admin-reviewed' and j.requirements->'longRunning'='true'::jsonb))
      and j.source in ('teaching-vacancies','jobtech','greenhouse','lever','ashby','smartrecruiters')
      and (p_provider is null or j.source=p_provider)
      and (p_job_id is null or j.id=p_job_id)
      and (p_job_id is not null or j.original_posted_at>=now()-interval '30 days' or
        (j.original_posted_at is null and j.posted_at>=now()-interval '30 days') or
        (j.expires_at>now() and (j.verification_status='government' or
          (j.verification_status='admin-reviewed' and j.requirements->'longRunning'='true'::jsonb))))
      and (c.next_check_at is null or c.next_check_at<=now())
      and case j.source
        when 'teaching-vacancies' then j.external_id ~ '^[a-z0-9-]+$'
          and j.source_url='https://teaching-vacancies.service.gov.uk/jobs/'||j.external_id
        when 'jobtech' then j.external_id ~ '^\d{5,20}$' and j.source_url ~ '^https://arbetsformedlingen\.se/platsbanken/annonser/'
        when 'greenhouse' then j.external_id ~ '^[A-Za-z0-9_-]+:\d+$' and (j.source_url ~ '^https://(job-)?boards\.greenhouse\.io/'
          or j.source_url ~ '[?&]gh_jid=\d+(&|$)')
        when 'lever' then j.external_id ~ '^[A-Za-z0-9_-]+:[a-fA-F0-9-]{36}$' and j.source_url ~ '^https://jobs\.(eu\.)?lever\.co/'
        when 'ashby' then j.external_id ~ '^[A-Za-z0-9_-]+:[a-fA-F0-9-]{36}$' and j.source_url ~ '^https://jobs\.ashbyhq\.com/'
        when 'smartrecruiters' then j.external_id ~ '^[A-Za-z0-9_-]+:\d+$' and j.source_url ~ '^https://jobs\.smartrecruiters\.com/'
      end
    order by (j.original_posted_at is null), (j.verification_status='pending'), j.last_verified_at asc nulls first,j.id limit 1
  ), claimed as (
    insert into public.job_verification_checks as c(job_id,next_check_at,attempt_id,outcome)
      select id,now()+interval '1 minute',gen_random_uuid(),'processing' from candidate
    on conflict on constraint job_verification_checks_pkey do update set
      next_check_at=excluded.next_check_at,attempt_id=excluded.attempt_id,outcome='processing'
    returning c.job_id,c.attempt_id
  )
  select j.id,j.source,j.external_id,j.company,j.source_url,j.updated_at,c.attempt_id
    from candidate j join claimed c on c.job_id=j.id;
end $$;

create or replace function public.finish_official_job_verification(
  p_id uuid, p_attempt uuid, p_revision timestamptz, p_outcome text, p_evidence jsonb
) returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if not public.finish_job_verification(p_id,p_attempt,p_revision,p_outcome) then return false; end if;
  if p_outcome='open' then
    update public.jobs set verification_status=case when verification_status='admin-reviewed' then 'admin-reviewed'
        when source in ('jobtech','teaching-vacancies') then 'government' else 'employer' end,
      original_posted_at=coalesce((p_evidence->>'publication')::timestamptz,original_posted_at),
      expires_at=coalesce((p_evidence->>'deadline')::timestamptz,expires_at),
      apply_url=coalesce(p_evidence->>'application',apply_url),
      canonical_url=coalesce(p_evidence->>'canonical',canonical_url)
      where id=p_id and status='active';
  end if;
  return true;
end $$;
