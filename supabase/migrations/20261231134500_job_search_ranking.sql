-- Keep keyword matching inside the already verified inventory and use bounded, deterministic tiers.
create or replace function public.job_search_relevance(
  keyword text, title_text text, company_text text, searchable text, document_terms tsvector,
  alternatives jsonb, typo_tolerance boolean, semantic double precision
)
returns double precision language sql immutable set search_path='' as $$
  select case
    when nullif(btrim(keyword),'') is null then 0
    when lower(title_text)=lower(keyword) then 10
    when strpos(lower(title_text),lower(keyword))>0 then 8
    when lower(company_text)=lower(keyword) then 7
    when exists (select 1 from jsonb_array_elements_text(coalesce(alternatives,'[]')) alt
      where to_tsvector('english',title_text) @@ plainto_tsquery('english',alt)) then 6
    when numnode(plainto_tsquery('english',keyword))>0 and document_terms @@ plainto_tsquery('english',keyword)
      then 4+least(1,ts_rank_cd(document_terms,plainto_tsquery('english',keyword))::double precision)
    when strpos(lower(searchable),lower(keyword))>0 then 3
    when typo_tolerance and char_length(keyword)>=5 and extensions.word_similarity(lower(keyword),lower(searchable))>=.46
      and not exists (
        select 1 from regexp_split_to_table(lower(btrim(keyword)), '\s+') as token
        where case when char_length(token)<4 then
          not token = any(regexp_split_to_array(lower(searchable),'[^[:alnum:]+#]+'))
          else extensions.strict_word_similarity(token,lower(searchable))<.44 end
      ) then 2+extensions.word_similarity(lower(keyword),lower(searchable))
    when semantic>=.55 then 1+least(.9,semantic)
    else 0
  end
$$;
revoke all on function public.job_search_relevance(text,text,text,text,tsvector,jsonb,boolean,double precision) from public,anon,authenticated;
grant execute on function public.job_search_relevance(text,text,text,text,tsvector,jsonb,boolean,double precision) to service_role;

create index if not exists job_search_verified_source_recent_idx on public.jobs(source,original_posted_at desc,id)
  where status='active' and closed_at is null and verification_status in ('employer','government','cross-verified','admin-reviewed');

create or replace function public.discover_hybrid_jobs(f jsonb, cities jsonb, start_at int, query_vector extensions.vector, embedding_model text)
returns jsonb language sql stable security invoker set search_path='' as $$
with corroborated as materialized (
  select job_id,corroborating_sources from public.job_source_corroboration
  where coalesce((f->>'crossVerification')::boolean,true)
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
 case when f?'userLat' and f?'userLon' and not j.remote then
 case when geo.lat is not null and geo.lon is not null then
  extensions.st_distance(
    extensions.st_setsrid(extensions.st_makepoint(geo.lon,geo.lat),4326)::extensions.geography,
    extensions.st_setsrid(extensions.st_makepoint((f->>'userLon')::float,(f->>'userLat')::float),4326)::extensions.geography
  ) / 1000
 else case when lower(j.country) in ('india','in') then (cities->public.job_normalized_city(j.city)->>'distance')::float end end end as km,
 case when f?'profileLat' and f?'profileLon' and not j.remote and geo.lat is not null and geo.lon is not null then
  extensions.st_distance(
   extensions.st_setsrid(extensions.st_makepoint(geo.lon,geo.lat),4326)::extensions.geography,
   extensions.st_setsrid(extensions.st_makepoint((f->>'profileLon')::float,(f->>'profileLat')::float),4326)::extensions.geography
  ) / 1000 end as profile_km,
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end as experience,
 case when f?'skills' then (select count(*) from unnest(string_to_array(lower(f->>'skills'),',')) term where length(term)>1 and strpos(lower(concat_ws(' ',title,category,location_text,array_to_string(skills,' '),snippet)),term)>0) else 0 end as matches,
 keyword_match.relevance as search_relevance
 from verified_listings j
 left join public.job_india_postal_codes postal on postal.postal_code=j.requirements->>'postalCode'
   and lower(j.country) in ('india','in')
   and (nullif(j.state,'') is null or postal.state is null or lower(j.state)=lower(postal.state))
 cross join lateral (select coalesce(j.workplace_lat,postal.lat,case when lower(j.country) in ('india','in') then (cities->public.job_normalized_city(j.city)->>'lat')::float end) as lat,
   coalesce(j.workplace_lon,postal.lon,case when lower(j.country) in ('india','in') then (cities->public.job_normalized_city(j.city)->>'lon')::float end) as lon) geo
 left join lateral (
   select t.job_id,t.title as english_title,t.description as english_description
   from public.job_translations t where t.job_id=j.id and t.state='translated'
     and t.source_fingerprint=md5(j.source_content::text)
 ) translated on true
 left join valid_embeddings v on v.job_id=j.id
 cross join lateral (
   select public.job_search_relevance(f->>'q',coalesce(translated.english_title,j.title),j.company,
     concat_ws(' ',translated.english_title,j.title,j.company,j.category,j.requirements->>'industry',array_to_string(j.skills,' ')),
     case when f?'q' then j.search || setweight(to_tsvector('english',concat_ws(' ',translated.english_title,
       translated.english_description,j.requirements->>'industry',j.source_content->>'description',j.snippet)),'D') else j.search end,
     f->'alternateKeywords',coalesce((f->>'typoTolerance')::boolean,true),v.similarity) relevance
 ) keyword_match
 where (not f?'verificationStatus' or coalesce(
   case when exists(select 1 from corroborated c where c.job_id=j.id) then 'cross-verified' end,
   verification_status)=f->>'verificationStatus')
 and (not f?'title' or strpos(lower(coalesce(translated.english_title,title)),lower(f->>'title'))>0 or exists(
   select 1 from jsonb_array_elements_text(coalesce(f->'alternateTitles','[]')) alternative
   where strpos(lower(coalesce(translated.english_title,title)),lower(alternative))>0))
 and (not f?'employer' or strpos(lower(company),lower(f->>'employer'))>0)
 and (not f?'country' or lower(country)=lower(f->>'country') or (lower(country) in ('india','in') and lower(f->>'country') in ('india','in')))
 and (not f?'state' or lower(coalesce(nullif(j.state,''),postal.state))=lower(f->>'state'))
 and (not f?'city' or public.job_normalized_city(j.city)=public.job_normalized_city(f->>'city'))
 and case f->>'region' when 'gujarat' then lower(j.state)='gujarat' or location_text ~* '\mgujarat\M' or cities->lower(city)->>'state'='Gujarat' and (country is null or lower(country) in ('india','in',lower(city)))
 when 'india' then lower(country) in ('india','in') or location_text ~* '\mindia\M' or lower(j.state)='gujarat' else true end
 and (not f?'location' or lower(f->>'location') in (lower(city),lower(j.state),lower(country),lower(location_text),lower(cities->public.job_normalized_city(j.city)->>'district')))
 and (not f?'district' or lower(coalesce(j.requirements->>'district',postal.district,cities->lower(city)->>'district'))=lower(f->>'district'))
 and (not f?'q' or keyword_match.relevance>0)
 and (not f?'industry' or strpos(lower(coalesce(j.requirements->>'industry','')),lower(f->>'industry'))>0)
 and (not f?'jobType' or job_type=f->>'jobType')
 and (not f?'category' or strpos(lower(category),lower(f->>'category'))>0)
 and (not f?'source' or source=f->>'source')
 and (not f?'remote' or remote=(f->>'remote')::boolean)
 and (not f?'days' or original_posted_at>=now()-(f->>'days')::int*interval '1 day')
 and (not f?'deadlineDays' or expires_at<=now()+(f->>'deadlineDays')::int*interval '1 day')
 and (not f?'education' or strpos(lower(concat_ws(' ',j.requirements->>'qualifications',j.requirements->>'preferredQualifications')),lower(f->>'education'))>0)
), filtered as (
 select id, posted_at, expires_at, salary_max, salary_min, currency,
   km, profile_km, matches, search_relevance, vacancy_key, verification_priority from eligible
 where (not f?'workMode' or mode=f->>'workMode') and (not f?'sector' or sector=f->>'sector')
 and (not f?'experienceLevel' or experience=f->>'experienceLevel')
 and ((f->>'region' is distinct from 'near-me' and not f?'postalRadius') or
   (km is not null and (not f?'radiusKm' or km<=(f->>'radiusKm')::float)))
), unique_jobs as (
 select * from filtered where start_at=-1
 union all
 (select distinct on (vacancy_key) * from filtered where start_at<>-1
   order by vacancy_key, verification_priority, posted_at desc,id)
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
 case when f->>'sort'='relevance' then search_relevance end desc,
 posted_at desc,id) as pos from unique_jobs
 order by pos offset greatest(0,least(start_at,200000)) limit case when start_at=-1 then null else 251 end
)
select coalesce(jsonb_agg((to_jsonb(j)-'search'-'dedupe_key'-'external_id'-'source_content') ||
 jsonb_build_object('verification_status',case when c.job_id is not null then 'cross-verified' else j.verification_status end,
 'corroborating_sources',to_jsonb(c.corroborating_sources),'km',r.km,'profile_km',r.profile_km,'search_relevance',r.search_relevance,
 'display_deadline',case when employer.evidence is not null then (employer.evidence->>'deadline')::timestamptz else j.expires_at end,'mode',
 coalesce(j.requirements->>'workplace', case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end), 'translation', case when t.state='translated' then jsonb_build_object('title',t.title,'description',t.description,'originalTitle',j.title,'originalDescription',j.source_content->>'description','language',t.source_language) end, 'sector',
 case when j.verification_status='government' or j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end,'experience',
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end) order by r.pos),'[]'::jsonb)
from ranked r join public.jobs j using(id)
left join lateral (
  select h.evidence from public.job_verification_history h
  where h.job_id=j.id and h.decision in ('cross-verified','admin-reviewed') and h.evidence->>'url'=j.apply_url
    and h.evidence->>'provider' is not null and (h.evidence->>'publishedAt')::timestamptz=j.original_posted_at
  order by h.id desc limit 1
) employer on j.verification_status in ('cross-verified','admin-reviewed')
left join public.job_translations t on t.job_id=j.id and t.source_fingerprint=md5(j.source_content::text)
left join corroborated c on c.job_id=j.id
$$;
revoke all on function public.discover_hybrid_jobs(jsonb,jsonb,int,extensions.vector,text) from public,anon,authenticated;
grant execute on function public.discover_hybrid_jobs(jsonb,jsonb,int,extensions.vector,text) to service_role;
