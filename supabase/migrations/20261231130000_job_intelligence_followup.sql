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
      and j.verification_status in ('pending','employer','government')
      and j.source in ('jobtech','greenhouse','lever','ashby','smartrecruiters')
      and (p_provider is null or j.source=p_provider)
      and (p_job_id is null or j.id=p_job_id)
      and (p_job_id is not null or j.original_posted_at>=now()-interval '30 days' or
        (j.original_posted_at is null and j.posted_at>=now()-interval '30 days'))
      and (c.next_check_at is null or c.next_check_at<=now())
      and case j.source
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
    update public.jobs set verification_status=case when source='jobtech' then 'government' else 'employer' end,
      original_posted_at=coalesce((p_evidence->>'publication')::timestamptz,original_posted_at),
      expires_at=coalesce((p_evidence->>'deadline')::timestamptz,expires_at),
      apply_url=coalesce(p_evidence->>'application',apply_url),
      canonical_url=coalesce(p_evidence->>'canonical',canonical_url)
      where id=p_id and status='active';
  end if;
  return true;
end $$;

alter table public.job_translations add column attempts integer not null default 0;
create or replace function public.claim_multilingual_job_translation(p_job_id uuid default null)
returns table (job_id uuid, title text, description text, company text, fingerprint text, language text, claimed_at timestamptz)
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(40419,3);
  if exists(select 1 from public.job_translations t
    where t.state='processing' and t.attempt_at>now()-interval '2 minutes') then return; end if;
  return query
  with candidate as materialized (
    select j.id,j.title,j.source_content->>'description' as original,j.company,
      md5(j.source_content::text) as fingerprint,j.source_content->>'language' as language,
      case when t.source_fingerprint=md5(j.source_content::text) then coalesce(t.attempts,0)+1 else 1 end as attempts
    from public.jobs j left join public.job_translations t on t.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.verification_status in ('government','employer','cross-verified','admin-reviewed')
      and (p_job_id is null or j.id=p_job_id)
      and j.source_content->>'language' ~ '^[a-z]{2,3}$' and j.source_content->>'language' not in ('en','und','zxx','mul')
      and length(j.source_content->>'description') between 30 and 12000
      and (t.job_id is null or t.source_fingerprint<>md5(j.source_content::text)
        or (t.state='failed' and ((p_job_id is not null and t.attempt_at<now()-interval '1 minute')
          or (t.attempts<4 and t.attempt_at<now()-make_interval(hours => least(24,2^least(t.attempts,4))::int))))
        or (t.state='processing' and t.attempt_at<now()-interval '5 minutes'))
    order by date_trunc('day',j.last_synced_at) asc nulls last,length(j.source_content->>'description'),j.id limit 1
  ), claimed as (
    insert into public.job_translations as previous (job_id,source_fingerprint,source_language,state,attempts)
      select id,candidate.fingerprint,candidate.language,'processing',candidate.attempts from candidate
    on conflict on constraint job_translations_pkey do update set source_fingerprint=excluded.source_fingerprint,
      source_language=excluded.source_language,state='processing',attempt_at=now(),title=null,description=null,attempts=excluded.attempts
    returning previous.job_id,previous.attempt_at
  )
  select candidate.id,candidate.title,candidate.original,candidate.company,candidate.fingerprint,candidate.language,claimed.attempt_at
    from candidate join claimed on claimed.job_id=candidate.id;
end $$;

-- One MVCC snapshot replaces the separate profile selection, data and preference reads.
create or replace function public.job_candidate_profile()
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',p.id,'name',p.profile_name,
    'data',case when live.updated_at>=selection.updated_at then live.data else p.profile_data end,
    'preferences',coalesce(prefs.preferences,'{}'::jsonb))
  from public.user_preferences selection
  join public.career_profiles p on p.id=selection.active_profile_id and p.user_id=selection.user_id and p.status='available'
  left join public.user_data live on live.user_id=p.user_id and live.data_key='careersphere-profile-'||p.user_id
  left join public.job_preferences prefs on prefs.user_id=p.user_id and prefs.profile_id=p.id
  where selection.user_id=(select auth.uid())
$$;

create table public.job_preview_profiles (
  profile_id uuid primary key references public.career_profiles on delete cascade,
  label text not null check (length(trim(label)) between 1 and 100),
  authorized_at timestamptz not null default now()
);
alter table public.job_preview_profiles enable row level security;
revoke all on public.job_preview_profiles from public,anon,authenticated;
grant all on public.job_preview_profiles to service_role;

create or replace function public.job_provider_verification_metrics()
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'invalidLinks',(select count(*) from public.jobs j where j.verification_status='suspicious'
      or (j.apply_url is not null and j.apply_url !~ '^https://[^/]+/[^/]+')),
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

revoke all on function public.claim_official_job_verification(text,uuid),
  public.finish_official_job_verification(uuid,uuid,timestamptz,text,jsonb),
  public.claim_multilingual_job_translation(uuid), public.job_provider_verification_metrics() from public,anon,authenticated;
grant execute on function public.claim_official_job_verification(text,uuid),
  public.finish_official_job_verification(uuid,uuid,timestamptz,text,jsonb),
  public.claim_multilingual_job_translation(uuid), public.job_provider_verification_metrics() to service_role;
revoke all on function public.job_candidate_profile() from public,anon;
grant execute on function public.job_candidate_profile() to authenticated;

create table public.job_match_recalculations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.job_preview_profiles(profile_id) on delete cascade,
  revision bigint not null,
  status text not null check (status in ('queued','running','completed','stale','failed')),
  eligible_total integer check (eligible_total>=0),
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create unique index job_match_one_recalculation on public.job_match_recalculations(profile_id)
  where status in ('queued','running');
alter table public.job_match_recalculations enable row level security;
revoke all on public.job_match_recalculations from public,anon,authenticated;
grant all on public.job_match_recalculations to service_role;

create or replace function public.claim_job_match_recalculation()
returns setof public.job_match_recalculations language sql security invoker set search_path='' as $$
  with candidate as (
    select id from public.job_match_recalculations
    where status='queued' or (status='running' and started_at<now()-interval '5 minutes')
    order by requested_at,id for update skip locked limit 1
  )
  update public.job_match_recalculations r set status='running',started_at=now()
  from candidate c where c.id=r.id returning r.*
$$;
revoke all on function public.claim_job_match_recalculation() from public,anon,authenticated;
grant execute on function public.claim_job_match_recalculation() to service_role;
