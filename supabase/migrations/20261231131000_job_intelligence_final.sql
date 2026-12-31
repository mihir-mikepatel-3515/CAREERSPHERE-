create or replace function public.discover_hybrid_jobs(f jsonb, cities jsonb, start_at int, query_vector extensions.vector, embedding_model text)
returns jsonb language sql stable security invoker set search_path='' as $$
with corroborated as materialized (
  select job_id,corroborating_sources from public.job_source_corroboration
), valid_embeddings as materialized (
  select e.job_id, 1 - (e.embedding operator(extensions.<=>) query_vector) as similarity
  from public.job_embeddings e join public.job_embedding_inputs() i using(job_id)
  where query_vector is not null and e.model=embedding_model and e.embedding is not null
    and e.source_fingerprint=i.fingerprint
), verified_listings as materialized (
 select j.* from public.jobs j
 where j.status='active' and j.source not in ('careersphere-sample','careersphere') and j.closed_at is null
 and j.verification_status in ('employer','government','cross-verified','admin-reviewed')
 and j.original_posted_at<=now()
 and (j.original_posted_at>=now() - make_interval(days => (f->>'maximumAge')::integer)
   or (j.expires_at>now() and (j.verification_status='government' or
     (j.verification_status='admin-reviewed' and j.requirements->'longRunning'='true'::jsonb))))
 and j.last_verified_at between now() - case when j.original_posted_at < now() - interval '14 days' then interval '3 days' else interval '7 days' end and now()
 and (j.expires_at is null or j.expires_at>now()) and j.source_url ~ '^https?://'
), eligible as (
 select j.id,j.original_posted_at as posted_at,j.expires_at,j.salary_max,j.salary_min,j.currency,
 coalesce(canonical_url, id::text) as vacancy_key,
 case verification_status when 'employer' then 0 when 'government' then 0 when 'cross-verified' then 1 else 2 end as verification_priority,
 coalesce(j.requirements->>'workplace', case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end) as mode,
 case when j.verification_status='government' or j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end as sector,
 case when f->>'region'='near-me' and not j.remote then
 case when j.workplace_lat is not null and j.workplace_lon is not null then
  extensions.st_distance(
    extensions.st_setsrid(extensions.st_makepoint(j.workplace_lon,j.workplace_lat),4326)::extensions.geography,
    extensions.st_setsrid(extensions.st_makepoint((f->>'userLon')::float,(f->>'userLat')::float),4326)::extensions.geography
  ) / 1000
 else (cities->lower(j.city)->>'distance')::float end end as km,
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end as experience,
 case when f?'skills' then (select count(*) from unnest(string_to_array(lower(f->>'skills'),',')) term where length(term)>1 and strpos(lower(concat_ws(' ',title,category,location_text,array_to_string(skills,' '),snippet)),term)>0) else 0 end as matches,
 case when f?'q' and strpos(lower(title),lower(f->>'q'))>0 then 1 else 0 end as title_match
 from verified_listings j
 left join lateral (
   select t.job_id,t.title as english_title,t.description as english_description
   from public.job_translations t where t.job_id=j.id and t.state='translated'
     and t.source_fingerprint=md5(j.source_content::text)
 ) translated on true
 left join valid_embeddings v on v.job_id=j.id
 where (not f?'verificationStatus' or coalesce(
   case when exists(select 1 from corroborated c where c.job_id=j.id) then 'cross-verified' end,
   verification_status)=f->>'verificationStatus')
 and (not f?'title' or strpos(lower(coalesce(translated.english_title,title)),lower(f->>'title'))>0)
 and (not f?'employer' or strpos(lower(company),lower(f->>'employer'))>0)
 and (not f?'country' or lower(country)=lower(f->>'country'))
 and (not f?'state' or lower(state)=lower(f->>'state'))
 and (not f?'city' or lower(city)=lower(f->>'city'))
 and case f->>'region' when 'gujarat' then lower(state)='gujarat' or location_text ~* '\mgujarat\M' or cities->lower(city)->>'state'='Gujarat' and (country is null or lower(country) in ('india','in',lower(city)))
 when 'india' then lower(country) in ('india','in') or location_text ~* '\mindia\M' or lower(state)='gujarat' else true end
 and (not f?'location' or lower(f->>'location') in (lower(city),lower(state),lower(country),lower(location_text),lower(cities->lower(city)->>'district')))
 and (not f?'district' or lower(cities->lower(city)->>'district')=lower(f->>'district') or lower(city)=lower(f->>'district'))
 and (not f?'q' or strpos(lower(concat_ws(' ',title,company,category,array_to_string(skills,' '),snippet)),lower(f->>'q'))>0 or search @@ plainto_tsquery('english',f->>'q')
   or (translated.job_id is not null and to_tsvector('english',concat_ws(' ',translated.english_title,translated.english_description)) @@ plainto_tsquery('english',f->>'q'))
   or v.similarity>=0.55)
 and (not f?'jobType' or job_type=f->>'jobType')
 and (not f?'category' or strpos(lower(category),lower(f->>'category'))>0)
 and (not f?'source' or source=f->>'source')
 and (not f?'remote' or remote=(f->>'remote')::boolean)
 and (not f?'days' or original_posted_at>=now()-(f->>'days')::int*interval '1 day')
 and (not f?'deadlineDays' or expires_at<=now()+(f->>'deadlineDays')::int*interval '1 day')
 and (not f?'education' or strpos(lower(concat_ws(' ',title,snippet)),lower(f->>'education'))>0)
), unique_jobs as (
 -- Discard display-only labels before DISTINCT. PostgreSQL can skip the
 -- regex work on unfiltered rows. Only the selected page needs all labels.
 select distinct on (vacancy_key) id, posted_at, expires_at, salary_max, salary_min, currency,
   km, matches, title_match from eligible
 where (not f?'workMode' or mode=f->>'workMode') and (not f?'sector' or sector=f->>'sector')
 and (not f?'experienceLevel' or experience=f->>'experienceLevel')
 and (f->>'region' is distinct from 'near-me' or (km is not null and (not f?'radiusKm' or km<=(f->>'radiusKm')::float)))
 order by vacancy_key, verification_priority, posted_at desc,id
), ranked as (
 select *,row_number() over(order by
 case when f->>'sort'='nearest' then km end asc nulls last,
 case when f->>'sort'='deadline' then expires_at end asc nulls last,
 case when f->>'sort' in ('salary','salary-desc','salary-asc') and coalesce(salary_max,salary_min) is not null
   then nullif(upper(currency),'') end asc nulls last,
 case when f->>'sort' in ('salary','salary-desc') and nullif(currency,'') is not null
   then coalesce(salary_max,salary_min) end desc nulls last,
 case when f->>'sort'='salary-asc' and nullif(currency,'') is not null
   then coalesce(salary_min,salary_max) end asc nulls last,
 case when f->>'sort'='recommended' or f?'skills' then matches end desc,
 case when f->>'sort'='relevance' then title_match end desc,
 posted_at desc,id) as pos from unique_jobs
 order by pos offset greatest(0,least(start_at,200000)) limit case when start_at=-1 then null else 251 end
)
select coalesce(jsonb_agg((to_jsonb(j)-'search'-'dedupe_key'-'external_id'-'source_content') ||
 jsonb_build_object('verification_status',case when c.job_id is not null then 'cross-verified' else j.verification_status end,
 'corroborating_sources',to_jsonb(c.corroborating_sources),'km',r.km,'mode',
 coalesce(j.requirements->>'workplace', case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end), 'translation', case when t.state='translated' then jsonb_build_object('title',t.title,'description',t.description,'originalTitle',j.title,'originalDescription',j.source_content->>'description','language',t.source_language) end, 'sector',
 case when j.verification_status='government' or j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end,'experience',
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end) order by r.pos),'[]'::jsonb)
from ranked r join public.jobs j using(id)
left join public.job_translations t on t.job_id=j.id and t.source_fingerprint=md5(j.source_content::text)
left join corroborated c on c.job_id=j.id
$$;
revoke all on function public.discover_hybrid_jobs(jsonb,jsonb,int,extensions.vector,text) from public,anon,authenticated;
grant execute on function public.discover_hybrid_jobs(jsonb,jsonb,int,extensions.vector,text) to service_role;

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
      and j.source in ('jobtech','greenhouse','lever','ashby','smartrecruiters')
      and (p_provider is null or j.source=p_provider)
      and (p_job_id is null or j.id=p_job_id)
      and (p_job_id is not null or j.original_posted_at>=now()-interval '30 days' or
        (j.original_posted_at is null and j.posted_at>=now()-interval '30 days') or
        (j.expires_at>now() and (j.verification_status='government' or
          (j.verification_status='admin-reviewed' and j.requirements->'longRunning'='true'::jsonb))))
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
    update public.jobs set verification_status=case when verification_status='admin-reviewed' then 'admin-reviewed'
        when source='jobtech' then 'government' else 'employer' end,
      original_posted_at=coalesce((p_evidence->>'publication')::timestamptz,original_posted_at),
      expires_at=coalesce((p_evidence->>'deadline')::timestamptz,expires_at),
      apply_url=coalesce(p_evidence->>'application',apply_url),
      canonical_url=coalesce(p_evidence->>'canonical',canonical_url)
      where id=p_id and status='active';
  end if;
  return true;
end $$;

create or replace view public.job_source_corroboration with (security_invoker=true) as
select j.id as job_id, array_agg(distinct mirror.source order by mirror.source) as corroborating_sources
from public.jobs j
join public.jobs mirror on mirror.canonical_url=j.canonical_url and mirror.source<>j.source
where j.verification_status in ('employer','government') and j.status='active' and j.closed_at is null
  and j.last_verified_at>now()-interval '3 days' and (j.expires_at is null or j.expires_at>now())
  and mirror.status='active' and mirror.closed_at is null and (mirror.expires_at is null or mirror.expires_at>now())
  and mirror.verification_status in ('pending','employer','government','admin-reviewed')
  and mirror.source not in ('careersphere','careersphere-sample') and mirror.source_url<>j.source_url
  and mirror.last_synced_at>now()-interval '3 days'
  and j.original_posted_at is not null and mirror.original_posted_at is not null
  and abs(extract(epoch from j.original_posted_at-mirror.original_posted_at))<=86400
  and lower(trim(j.title))=lower(trim(mirror.title))
  and lower(trim(j.company))=lower(trim(mirror.company))
  and lower(trim(j.location_text))=lower(trim(mirror.location_text))
  and j.salary_min is not distinct from mirror.salary_min
  and j.salary_max is not distinct from mirror.salary_max
  and j.expires_at is not distinct from mirror.expires_at
  and (j.source_content->>'description' is null or mirror.source_content->>'description' is null
    or lower(regexp_replace(j.source_content->>'description','[[:space:]]+',' ','g')) =
       lower(regexp_replace(mirror.source_content->>'description','[[:space:]]+',' ','g')))
  and (j.requirements->>'minimumMonths' is null or mirror.requirements->>'minimumMonths' is null
    or j.requirements->>'minimumMonths'=mirror.requirements->>'minimumMonths')
  and (j.requirements->>'maximumMonths' is null or mirror.requirements->>'maximumMonths' is null
    or j.requirements->>'maximumMonths'=mirror.requirements->>'maximumMonths')
group by j.id;

create or replace function public.job_intelligence_record_queue(p_status text,p_provider text,p_offset int)
returns jsonb language sql stable security invoker set search_path='' as $$
  with corroborated as materialized (
    select c.* from public.job_source_corroboration c where p_status='cross-verified'
  ), records as (
    select j.id,j.title,j.company,j.source,j.source_url,j.apply_url,j.employer_url,
      j.original_posted_at,j.expires_at,j.last_verified_at,j.requirements,
      coalesce(case when c.job_id is not null then 'cross-verified' end,j.verification_status) as verification_status,
      c.corroborating_sources
    from public.jobs j left join corroborated c on c.job_id=j.id
    left join public.job_translations t on t.job_id=j.id and p_status in ('translated','translation-failed')
      and t.source_fingerprint=md5(j.source_content::text)
    where (p_provider is null or j.source=p_provider) and
      case p_status
        when 'all' then true
        when 'active-verified' then j.status='active' and j.closed_at is null
          and j.verification_status in ('employer','government','cross-verified','admin-reviewed')
          and (j.expires_at is null or j.expires_at>now())
        when 'expired' then j.status='expired' or j.closed_at is not null or j.expires_at<=now()
        when 'flagged' then j.verification_status in ('suspicious','rejected','conflicting')
        when 'cross-verified' then j.verification_status='cross-verified' or c.job_id is not null
        when 'invalid' then j.verification_status='suspicious' or (j.apply_url is not null and j.apply_url !~ '^https://[^/]+/[^/]+')
        when 'duplicates' then exists(select 1 from public.jobs other where other.canonical_url=j.canonical_url and other.id<j.id)
        when 'translated' then t.state='translated'
        when 'translation-failed' then t.state='failed'
        else j.verification_status=p_status
      end
    order by j.posted_at desc,j.id offset greatest(p_offset,0) limit 41
  )
  select coalesce(jsonb_agg(to_jsonb(records)),'[]'::jsonb) from records
$$;
revoke all on function public.job_intelligence_record_queue(text,text,int) from public,anon,authenticated;
grant execute on function public.job_intelligence_record_queue(text,text,int) to service_role;
alter table public.job_match_recalculations add column duration_ms integer check (duration_ms>=0);
