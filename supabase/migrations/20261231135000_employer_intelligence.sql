create table public.job_employers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 150),
  website text not null unique check (website ~ '^https://[a-z0-9.-]+/$'),
  source_url text not null,
  board_key text unique check (board_key ~ '^(ashby|greenhouse|lever|smartrecruiters):[a-z0-9_-]{1,70}$'),
  status text not null default 'pending' check (status in ('pending','verified','rejected','blocked')),
  status_before_block text check (status_before_block in ('pending','verified','rejected')),
  facts jsonb not null default '{}' check (jsonb_typeof(facts)='object'),
  verified_at timestamptz,
  last_checked_at timestamptz,
  next_check_at timestamptz default now(),
  revision integer not null default 1
);
alter table public.jobs add column employer_id uuid references public.job_employers on delete set null;
create index jobs_unassigned_employer_board_idx on public.jobs (lower(source||':'||split_part(external_id,':',1)))
  where employer_id is null;
create index jobs_employer_posted_idx on public.jobs (employer_id,original_posted_at desc,id) where employer_id is not null;
create index jobs_employer_canonical_idx on public.jobs (employer_id,canonical_url) where employer_id is not null and canonical_url is not null;
create index job_employers_due_idx on public.job_employers(next_check_at) where status in ('pending','verified');

create table public.job_employer_history (
  id bigint generated always as identity primary key,
  employer_id uuid not null references public.job_employers on delete cascade,
  action text not null,
  note text not null,
  source_url text not null,
  actor uuid,
  created_at timestamptz not null default now()
);
create index job_employer_history_latest_idx on public.job_employer_history(employer_id,created_at desc);
create table public.job_employer_reports (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.job_employers on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  category text not null check (category in ('impersonation','payment','conflicting','other')),
  reason text not null check (length(trim(reason)) between 1 and 1000),
  disposition text not null default 'open' check (disposition in ('open','dismissed','resolved')),
  resolution text,
  created_at timestamptz not null default now()
);
create unique index job_employer_report_open_idx on public.job_employer_reports(employer_id,reporter) where disposition='open';
create index job_employer_report_queue_idx on public.job_employer_reports(disposition,created_at desc);
create table public.job_employer_analysis (
  employer_id uuid not null references public.job_employers on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  profile_id uuid not null references public.career_profiles on delete cascade,
  input_key text not null,
  response jsonb,
  expires_at timestamptz not null,
  primary key (employer_id,owner_id,profile_id)
);
alter table public.job_employers enable row level security;
alter table public.job_employer_history enable row level security;
alter table public.job_employer_reports enable row level security;
alter table public.job_employer_analysis enable row level security;
revoke all on public.job_employers,public.job_employer_history,public.job_employer_reports,public.job_employer_analysis from public,anon,authenticated;
grant all on public.job_employers,public.job_employer_history,public.job_employer_reports,public.job_employer_analysis to service_role;

create function public.assign_job_employer() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.employer_id is not null and (tg_op='INSERT' or
    (new.source,new.external_id,new.company) is not distinct from (old.source,old.external_id,old.company)) then
    return new;
  end if;
  select id into new.employer_id from public.job_employers
    where board_key = lower(new.source||':'||split_part(new.external_id,':',1))
      and status in ('verified','blocked') and lower(trim(name))=lower(trim(new.company));
  return new;
end $$;
revoke all on function public.assign_job_employer() from public,anon,authenticated;
create trigger jobs_employer_identity before insert or update of source,external_id,company on public.jobs
for each row execute function public.assign_job_employer();
create trigger employers_recommendation_change after update of status on public.job_employers
for each row when ((old.status='blocked') is distinct from (new.status='blocked'))
execute function public.invalidate_job_recommendation_cache();

create function public.save_job_employer(p_id uuid,p_revision int,p_data jsonb,p_action text,p_note text,p_actor uuid)
returns public.job_employers language plpgsql security invoker set search_path='' as $$
declare item public.job_employers;
begin
  if p_id is null then
    insert into public.job_employers(name,website,source_url,board_key)
    values(p_data->>'name',p_data->>'website',p_data->>'source_url',p_data->>'board_key') returning * into item;
  else
    update public.job_employers set
      name=coalesce(p_data->>'name',name),
      source_url=coalesce(p_data->>'source_url',source_url),
      board_key=case when p_data?'board_key' then p_data->>'board_key' else board_key end,
      facts=coalesce(p_data->'facts',facts),
      verified_at=case when p_data?'verified_at' then (p_data->>'verified_at')::timestamptz else verified_at end,
      last_checked_at=coalesce((p_data->>'last_checked_at')::timestamptz,last_checked_at),
      next_check_at=coalesce((p_data->>'next_check_at')::timestamptz,next_check_at),
      status_before_block=case when p_action='block' and status<>'blocked' then status
        when p_action='unblock' then null else status_before_block end,
      status=coalesce(p_data->>'status',status),
      revision=revision+1
    where id=p_id and revision=p_revision returning * into item;
    if not found then raise exception 'Employer changed. Reload before saving.' using errcode='40001'; end if;
  end if;
  if item.status in ('verified','blocked') and item.board_key is not null then
    update public.jobs set employer_id=item.id
      where employer_id is null and lower(source||':'||split_part(external_id,':',1))=item.board_key
        and lower(trim(company))=lower(trim(item.name));
  end if;
  insert into public.job_employer_history(employer_id,action,note,source_url,actor)
    values(item.id,p_action,p_note,item.source_url,p_actor);
  return item;
end $$;

create function public.claim_job_employers()
returns setof public.job_employers language sql security invoker set search_path='' as $$
  with due as (
    select id from public.job_employers where status in ('pending','verified') and next_check_at<=now()
    order by next_check_at,id limit 4 for update skip locked
  )
  update public.job_employers employer set next_check_at=now()+interval '1 day',revision=revision+1
  from due where employer.id=due.id returning employer.*
$$;

create function public.review_job_employer_report(p_id uuid,p_disposition text,p_note text,p_actor uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare item uuid;
begin
  update public.job_employer_reports set disposition=p_disposition,resolution=p_note
    where id=p_id and disposition='open' returning employer_id into item;
  if item is null then return null; end if;
  insert into public.job_employer_history(employer_id,action,note,source_url,actor)
    select id,'report-'||p_disposition,p_note,source_url,p_actor from public.job_employers where id=item;
  return item;
end $$;
revoke all on function public.save_job_employer(uuid,int,jsonb,text,text,uuid),
  public.claim_job_employers(),public.review_job_employer_report(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.save_job_employer(uuid,int,jsonb,text,text,uuid),
  public.claim_job_employers(),public.review_job_employer_report(uuid,text,text,uuid) to service_role;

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
),
 blocked_employers as materialized (select id from public.job_employers where status='blocked'),
 blocked_canonicals as materialized (
  select distinct j.canonical_url from blocked_employers b join public.jobs j on j.employer_id=b.id
  where j.canonical_url is not null
 ), verified_listings as materialized (
 select j.* from public.jobs j
 where j.status='active' and j.source not in ('careersphere-sample','careersphere') and j.closed_at is null
 and j.verification_status in ('employer','government','cross-verified','admin-reviewed')
 and (not f?'employerId' or j.employer_id=(f->>'employerId')::uuid)
 and not exists(select 1 from blocked_employers b where b.id=j.employer_id)
 and not exists(select 1 from blocked_canonicals b where b.canonical_url=j.canonical_url)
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

create function public.claim_employer_analysis(p_employer uuid,p_owner uuid,p_profile uuid,p_key text)
returns boolean language sql security invoker set search_path='' as $$
  with claimed as (
    insert into public.job_employer_analysis as entry(employer_id,owner_id,profile_id,input_key,expires_at)
      select p_employer,p_owner,p_profile,p_key,now()+interval '20 seconds'
      where exists(select 1 from public.career_profiles where id=p_profile and user_id=p_owner)
    on conflict (employer_id,owner_id,profile_id) do update
      set input_key=excluded.input_key,response=null,expires_at=excluded.expires_at
      where entry.input_key<>excluded.input_key or entry.expires_at<=now()
    returning employer_id
  ) select exists(select 1 from claimed)
$$;
revoke all on function public.claim_employer_analysis(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_employer_analysis(uuid,uuid,uuid,text) to service_role;

create function public.job_employer_duplicate_ids()
returns uuid[] language sql stable security invoker set search_path='' as $$
  select coalesce(array_agg(id),'{}') from (
    select id,count(*) over (partition by lower(regexp_replace(name,'[^[:alnum:]]','','g'))) duplicates
    from public.job_employers
  ) matches where duplicates>1
$$;
revoke all on function public.job_employer_duplicate_ids() from public,anon,authenticated;
grant execute on function public.job_employer_duplicate_ids() to service_role;

create function public.link_verified_job_employer(p_employer uuid,p_revision int,p_job uuid,p_note text,p_actor uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare item public.job_employers;
begin
  select * into item from public.job_employers where id=p_employer and revision=p_revision and status='verified' for update;
  if not found then raise exception 'Employer changed or is not verified.' using errcode='40001'; end if;
  update public.jobs set employer_id=item.id where id=p_job
    and (employer_id is null or employer_id=item.id)
    and lower(trim(company))=lower(trim(item.name))
    and verification_status in ('employer','government','cross-verified','admin-reviewed');
  if not found then return false; end if;
  insert into public.job_employer_history(employer_id,action,note,source_url,actor)
    values(item.id,'link-vacancy',p_note||' ('||p_job::text||')',item.source_url,p_actor);
  return true;
end $$;
revoke all on function public.link_verified_job_employer(uuid,int,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.link_verified_job_employer(uuid,int,uuid,text,uuid) to service_role;
