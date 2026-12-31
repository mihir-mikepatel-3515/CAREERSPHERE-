create extension if not exists vector with schema extensions;

create table public.job_embeddings (
  job_id uuid primary key references public.jobs on delete cascade,
  source_fingerprint text not null,
  model text not null,
  embedding extensions.vector(384),
  attempted_at timestamptz not null default now()
);
alter table public.job_embeddings enable row level security;
revoke all on public.job_embeddings from anon, authenticated;
grant all on public.job_embeddings to service_role;

create or replace function public.job_embedding_inputs()
returns table(job_id uuid, fingerprint text, content text)
language sql stable security invoker set search_path='' as $$
  select j.id, md5(jsonb_build_array(j.title,j.snippet,j.skills,j.source_content,t.title,t.description)::text),
    concat_ws('. ',coalesce(t.title,j.title),array_to_string(j.skills,', '),
      left(coalesce(t.description, nullif(j.source_content->>'description',''),j.snippet),1600))
  from public.jobs j left join public.job_translations t
    on t.job_id=j.id and t.state='translated' and t.source_fingerprint=md5(j.source_content::text)
  where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
    and j.verification_status in ('employer','government','cross-verified','admin-reviewed')
    and j.original_posted_at between now()-interval '30 days' and now()
    and (t.job_id is not null or coalesce(j.source_content->>'language','en')='en')
$$;

create or replace function public.claim_job_embeddings(p_model text, p_limit int)
returns table(job_id uuid, fingerprint text, content text, claimed_at timestamptz)
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(40419,4);
  return query
  with candidates as materialized (
    select i.* from public.job_embedding_inputs() i left join public.job_embeddings e using(job_id)
    where e.job_id is null or
      (e.embedding is not null and (e.source_fingerprint<>i.fingerprint or e.model<>p_model)) or
      (e.embedding is null and e.attempted_at<now()-interval '15 minutes')
    order by i.job_id limit greatest(1,least(32,p_limit))
  ), claimed as (
    insert into public.job_embeddings as e(job_id,source_fingerprint,model)
      select c.job_id,c.fingerprint,p_model from candidates c
    on conflict on constraint job_embeddings_pkey do update set source_fingerprint=excluded.source_fingerprint,
      model=excluded.model, attempted_at=now(), embedding=null
    returning e.job_id,e.attempted_at
  )
  select c.job_id,c.fingerprint,c.content,l.attempted_at from candidates c join claimed l using(job_id);
end $$;

create table public.job_verification_checks (
  job_id uuid primary key references public.jobs on delete cascade,
  next_check_at timestamptz not null,
  attempt_id uuid not null,
  outcome text not null check (outcome in ('processing','open','closed','conflicting','unavailable')),
  checked_at timestamptz
);
alter table public.job_verification_checks enable row level security;
revoke all on public.job_verification_checks from anon, authenticated;
grant all on public.job_verification_checks to service_role;

create or replace function public.claim_job_verification()
returns table(job_id uuid, source text, external_id text, company text, source_url text, updated_at timestamptz, attempt_id uuid)
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(40419,5);
  -- Shared by Admin and scheduler. One detail request every five seconds across instances.
  if exists(select 1 from public.job_verification_checks c where
    c.next_check_at>now() and (c.outcome='processing' or c.checked_at>now()-interval '5 seconds'))
  then return; end if;
  return query
  with candidate as materialized (
    select j.id,j.source,j.external_id,j.company,j.source_url,j.updated_at
    from public.jobs j left join public.job_verification_checks c on c.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.verification_status in ('employer','government')
      and j.source in ('jobtech','greenhouse','lever')
      and j.original_posted_at>=now()-interval '30 days'
      and (c.next_check_at is null or c.next_check_at<=now())
    order by j.last_verified_at asc nulls first,j.id limit 1
  ), claimed as (
    insert into public.job_verification_checks as c(job_id, next_check_at, attempt_id, outcome)
      select id,now()+interval '1 minute',gen_random_uuid(),'processing' from candidate
    on conflict on constraint job_verification_checks_pkey do update set
      next_check_at=excluded.next_check_at,attempt_id=excluded.attempt_id,outcome='processing'
    returning c.job_id,c.attempt_id
  )
  select j.id,j.source,j.external_id,j.company,j.source_url,j.updated_at,c.attempt_id
    from candidate j join claimed c on c.job_id=j.id;
end $$;

create or replace function public.finish_job_verification(p_id uuid, p_attempt uuid, p_revision timestamptz, p_outcome text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if p_outcome not in ('open','closed','conflicting','unavailable') then return false; end if;
  update public.job_verification_checks set outcome=p_outcome,checked_at=now(),
    next_check_at=now()+case when p_outcome='unavailable' then interval '1 hour' else interval '1 day' end
    where job_id=p_id and attempt_id=p_attempt and outcome='processing';
  if not found then return false; end if;
  if p_outcome='unavailable' then return true; end if;
  update public.jobs set updated_at=now(),last_verified_at=now(),
    verification_status=case p_outcome when 'closed' then 'expired' when 'conflicting' then 'conflicting' else verification_status end,
    status=case when p_outcome='closed' then 'expired' else status end,
    closed_at=case when p_outcome='closed' then now() else closed_at end
    where id=p_id and updated_at=p_revision and status='active' and closed_at is null;
  if not found then return false; end if;
  insert into public.job_verification_history(job_id,decision,note)
    values(p_id,p_outcome,'Official provider vacancy detail check');
  return true;
end $$;

create index jobs_recent_corroboration_idx on public.jobs(canonical_url,last_synced_at)
  where canonical_url is not null and status='active' and closed_at is null
    and original_posted_at is not null and verification_status in ('pending','employer','government','admin-reviewed');

-- A separate feed can corroborate an official vacancy, but cannot establish eligibility on its own.
create view public.job_source_corroboration with (security_invoker=true) as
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
group by j.id;
revoke all on public.job_source_corroboration from anon,authenticated;
grant select on public.job_source_corroboration to service_role;

create or replace function public.job_corroborated_queue()
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(records)),'[]'::jsonb)
  from (
    select j.id,j.title,j.company,j.source,j.source_url,j.apply_url,j.original_posted_at,j.expires_at,
      'cross-verified' as verification_status,j.requirements,c.corroborating_sources
    from public.jobs j join public.job_source_corroboration c on c.job_id=j.id
    order by j.original_posted_at desc,j.id limit 40
  ) records
$$;
revoke all on function public.job_corroborated_queue() from public,anon,authenticated;
grant execute on function public.job_corroborated_queue() to service_role;
create or replace function public.job_intelligence_metrics()
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'indexed',(select count(*) from public.jobs),
    'pending',(select count(*) from public.jobs where verification_status='pending'),
    'expired',(select count(*) from public.jobs where status='expired' or closed_at is not null or expires_at<=now()),
    'verified',(select count(*) from public.jobs where status='active' and closed_at is null
      and verification_status in ('employer','government','cross-verified','admin-reviewed') and (expires_at is null or expires_at>now())),
    'flagged',(select count(*) from public.jobs where verification_status in ('suspicious','rejected','conflicting')),
    'crossVerified',(select count(*) from (
      select job_id from public.job_source_corroboration
      union select id from public.jobs where verification_status='cross-verified'
    ) corroborated),
    'duplicates',(select count(*)-count(distinct canonical_url) from public.jobs where canonical_url is not null),
    'translated',(select count(*) from public.job_translations t join public.jobs j on j.id=t.job_id where t.state='translated' and t.source_fingerprint=md5(j.source_content::text)),
    'translationFailed',(select count(*) from public.job_translations t join public.jobs j on j.id=t.job_id where t.state='failed' and t.source_fingerprint=md5(j.source_content::text)),
    'embedded',(select count(*) from public.job_embeddings e join public.job_embedding_inputs() i using(job_id)
      where e.embedding is not null and e.source_fingerprint=i.fingerprint),
    'checked',(select count(*) from public.job_verification_checks where checked_at is not null),
    'providers',(select jsonb_object_agg(source,total order by source) from (select source,count(*) total from public.jobs group by source) grouped)
  )
$$;

revoke all on function public.job_embedding_inputs(), public.claim_job_embeddings(text,int),
  public.claim_job_verification(),public.finish_job_verification(uuid,uuid,timestamptz,text), public.job_intelligence_metrics()
  from public,anon,authenticated;
grant execute on function public.job_embedding_inputs(),public.claim_job_embeddings(text,int),
  public.claim_job_verification(),public.finish_job_verification(uuid,uuid,timestamptz,text),public.job_intelligence_metrics() to service_role;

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
 and j.original_posted_at between now() - make_interval(days => (f->>'maximumAge')::integer) and now()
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
 order by pos offset greatest(0,least(start_at,200000)) limit 251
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


create or replace function public.claim_job_translation()
returns table (job_id uuid, title text, description text, fingerprint text, language text)
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(40419, 3);
  if exists(select 1 from public.job_translations t
    where t.state='processing' and t.attempt_at>now()-interval '2 minutes') then return; end if;
  return query
  with candidate as (
    select j.id, j.title, j.source_content->>'description' as original,
      md5(j.source_content::text) as fingerprint, j.source_content->>'language' as language
    from public.jobs j
    left join public.job_translations t on t.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.source='jobtech' and j.source_content->>'language'='sv'
      and length(j.source_content->>'description') between 30 and 12000
      and (t.job_id is null or (t.state<>'processing' and t.source_fingerprint<>md5(j.source_content::text))
        or (t.state='failed' and t.attempt_at<now()-interval '24 hours')
        or (t.state='processing' and t.attempt_at<now()-interval '5 minutes'))
    order by date_trunc('day',j.last_synced_at) asc nulls last, length(j.source_content->>'description'),j.id limit 1
  ), claimed as (
    insert into public.job_translations as previous (job_id,source_fingerprint,source_language,state)
      select id,candidate.fingerprint,candidate.language,'processing' from candidate
    on conflict on constraint job_translations_pkey do update set source_fingerprint=excluded.source_fingerprint,
      source_language=excluded.source_language, state='processing', attempt_at=now(), title=null, description=null
    returning previous.job_id
  )
  select candidate.id,candidate.title,candidate.original,candidate.fingerprint,candidate.language
    from candidate join claimed on claimed.job_id=candidate.id;
end $$;
revoke all on function public.claim_job_translation() from public,anon,authenticated;
grant execute on function public.claim_job_translation() to service_role;
