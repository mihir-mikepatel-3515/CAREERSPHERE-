create or replace function public.discover_jobs(f jsonb, cities jsonb, start_at int default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
with eligible as (
 select j.id,j.posted_at,j.expires_at,j.salary_max,j.salary_min,j.dedupe_key,
 case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end as mode,
 case when j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end as sector,
 case when f->>'region'='near-me' and not j.remote then
 case when j.workplace_lat is not null and j.workplace_lon is not null then
  12742*asin(sqrt(least(1.0,power(sin(radians(j.workplace_lat-(f->>'userLat')::float)/2),2)+cos(radians((f->>'userLat')::float))*cos(radians(j.workplace_lat))*power(sin(radians(j.workplace_lon-(f->>'userLon')::float)/2),2))))
 else (cities->lower(j.city)->>'distance')::float end end as km,
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end as experience,
 case when f?'skills' then (select count(*) from unnest(string_to_array(lower(f->>'skills'),',')) term where length(term)>1 and strpos(lower(concat_ws(' ',title,category,location_text,array_to_string(skills,' '),snippet)),term)>0) else 0 end as matches,
 case when f?'q' and strpos(lower(title),lower(f->>'q'))>0 then 1 else 0 end as title_match
 from public.jobs j
 where status='active' and (expires_at is null or expires_at>now()) and source_url ~ '^https?://'
 and case f->>'region' when 'gujarat' then lower(state)='gujarat' or location_text ~* '\mgujarat\M' or cities->lower(city)->>'state'='Gujarat' and (country is null or lower(country) in ('india','in',lower(city)))
 when 'india' then lower(country) in ('india','in') or location_text ~* '\mindia\M' or lower(state)='gujarat' else true end
 and (not f?'location' or strpos(lower(concat_ws(' ',city,state,country,location_text)),lower(f->>'location'))>0)
 and (not f?'district' or lower(cities->lower(city)->>'district')=lower(f->>'district') or lower(city)=lower(f->>'district'))
 and (not f?'q' or strpos(lower(concat_ws(' ',title,company,category,array_to_string(skills,' '),snippet)),lower(f->>'q'))>0 or search @@ plainto_tsquery('english',f->>'q'))
 and (not f?'jobType' or job_type=f->>'jobType')
 and (not f?'category' or strpos(lower(category),lower(f->>'category'))>0)
 and (not f?'source' or source=f->>'source')
 and (not f?'remote' or remote=(f->>'remote')::boolean)
 and (not f?'days' or posted_at>=now()-(f->>'days')::int*interval '1 day')
 and (not f?'deadlineDays' or expires_at<=now()+(f->>'deadlineDays')::int*interval '1 day')
 and (not f?'salaryMin' or (currency='INR' and coalesce(salary_max,salary_min)>=(f->>'salaryMin')::numeric))
 and (not f?'salaryMax' or coalesce(salary_min,salary_max)<=(f->>'salaryMax')::numeric)
 and (not f?'education' or strpos(lower(concat_ws(' ',title,snippet)),lower(f->>'education'))>0)
), unique_jobs as (
 -- Discard display-only labels before DISTINCT. PostgreSQL can skip the
 -- regex work on unfiltered rows. Only the selected page needs all labels.
 select distinct on (dedupe_key) id, posted_at, expires_at, salary_max, salary_min,
   km, matches, title_match from eligible
 where (not f?'workMode' or mode=f->>'workMode') and (not f?'sector' or sector=f->>'sector')
 and (not f?'experienceLevel' or experience=f->>'experienceLevel')
 and (f->>'region' is distinct from 'near-me' or (km is not null and (not f?'radiusKm' or km<=(f->>'radiusKm')::float)))
 order by dedupe_key,posted_at desc,id
), ranked as (
 select *,row_number() over(order by
 case when f->>'sort'='nearest' then km end asc nulls last,
 case when f->>'sort'='deadline' then expires_at end asc nulls last,
 case when f->>'sort'='salary' then coalesce(salary_max,salary_min) end desc nulls last,
 case when f->>'sort'='recommended' or f?'skills' then matches end desc,
 case when f->>'sort'='relevance' then title_match end desc,
 posted_at desc,id) as pos from unique_jobs
 order by pos offset greatest(0,least(start_at,200000)) limit (case when f->>'rankingWindow'='true' then 101 else 21 end)
)
select coalesce(jsonb_agg((to_jsonb(j)-'search'-'dedupe_key'-'external_id'-'workplace_lat'-'workplace_lon') ||
 jsonb_build_object('km',r.km,'mode',
 case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end,'sector',
 case when j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end,'experience',
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end) order by r.pos),'[]'::jsonb)
from ranked r join public.jobs j using(id)
$$;
revoke all on function public.discover_jobs(jsonb,jsonb,int) from public;
grant execute on function public.discover_jobs(jsonb,jsonb,int) to anon,authenticated,service_role;
