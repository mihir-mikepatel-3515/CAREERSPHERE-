-- Keep all scheduler decisions and enqueue writes in the same transaction.
create or replace function public.update_job_sync_settings(p_provider text, p_patch jsonb)
returns public.provider_settings
language sql
set search_path = ''
as $$
  insert into public.provider_settings as settings (provider, enabled, config)
  values (p_provider, coalesce((p_patch->>'enabled')::boolean, true), p_patch - 'enabled')
  on conflict (provider) do update
  set enabled = coalesce((p_patch->>'enabled')::boolean, settings.enabled),
      config = settings.config || (p_patch - 'enabled'),
      updated_at = now()
  returning settings.*
$$;

create index if not exists sync_queue_provider_created_idx on public.sync_queue (provider, created_at desc);

create or replace function public.enqueue_job_sync(p_units jsonb, p_automatic boolean)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  schedule public.provider_settings%rowtype;
  dispatched_at timestamptz;
  interval_minutes integer;
  inserted integer;
begin
  perform pg_advisory_xact_lock(40419, 1);
  insert into public.provider_settings (provider) values ('__schedule__') on conflict do nothing;
  select * into schedule from public.provider_settings where provider = '__schedule__' for update;

  if p_automatic and (not schedule.enabled or schedule.config->>'paused' = 'true') then
    return jsonb_build_object('enqueued', 0, 'state', 'paused');
  end if;

  dispatched_at := (schedule.config->>'lastDispatchAt')::timestamptz;
  interval_minutes := coalesce((schedule.config->>'intervalMinutes')::integer, 30);
  if p_automatic and dispatched_at + make_interval(mins => interval_minutes) > now() then
    return jsonb_build_object('enqueued', 0, 'state', 'not-due');
  end if;

  with eligible as (
    select distinct unit.provider, unit.params
    from jsonb_to_recordset(p_units) as unit(provider text, params jsonb, "minimumMinutes" integer)
    left join public.provider_settings pref on pref.provider = unit.provider
    where coalesce(pref.enabled, true)
      and not exists (
        select 1 from public.sync_queue q
        where q.provider = unit.provider and (
          q.status in ('queued', 'processing') or
          q.created_at > now() - make_interval(mins => greatest(
            unit."minimumMinutes", coalesce((pref.config->>'intervalMinutes')::integer, 0)
          ))
        )
      )
  )
  insert into public.sync_queue (provider, params)
  select provider, params from eligible;
  get diagnostics inserted = row_count;

  if p_automatic then
    update public.provider_settings
      set config = config || jsonb_build_object('lastDispatchAt', now())
      where provider = '__schedule__';
  end if;

  return jsonb_build_object('enqueued', inserted, 'state', 'checked');
end
$$;

create or replace function public.claim_job_sync_work(p_providers text[], p_automatic boolean)
returns setof public.sync_queue
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(40419, 1);
  if p_automatic and exists (
    select 1 from public.provider_settings s
    where s.provider = '__schedule__' and (not s.enabled or s.config->>'paused' = 'true')
  ) then
    return;
  end if;

  return query
  with due as (
    select q.id
    from public.sync_queue q
    left join public.provider_settings pref on pref.provider = q.provider
    where q.provider = any(p_providers)
      and coalesce(pref.enabled, true)
      and ((q.status = 'queued' and q.run_after <= now())
        or (q.status = 'processing' and q.updated_at < now() - interval '3 minutes'))
      and not exists (
        select 1 from public.sync_queue running where running.provider = q.provider
        and running.status = 'processing' and running.updated_at >= now() - interval '3 minutes'
      )
    order by q.run_after, q.created_at, q.id
    limit 1
    for update of q skip locked
  )
  update public.sync_queue q
  set status = 'processing', attempts = q.attempts + 1, updated_at = now()
  from due where q.id = due.id
  returning q.*;
end
$$;

revoke all on function public.update_job_sync_settings(text, jsonb) from public, anon, authenticated;
revoke all on function public.enqueue_job_sync(jsonb, boolean) from public, anon, authenticated;
revoke all on function public.claim_job_sync_work(text[], boolean) from public, anon, authenticated;
grant execute on function public.update_job_sync_settings(text, jsonb) to service_role;
grant execute on function public.enqueue_job_sync(jsonb, boolean) to service_role;
grant execute on function public.claim_job_sync_work(text[], boolean) to service_role;

-- Match the discovery RPC and detail page at the public catalog boundary.
alter policy "Anyone can read active jobs" on public.jobs
  using (status = 'active' and source <> 'careersphere-sample' and (expires_at is null or expires_at > now()));

-- Apply salary ordering before pagination and compare like currencies only.
create or replace function public.discover_jobs(f jsonb, cities jsonb, start_at int default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
with eligible as (
 select j.id,j.posted_at,j.expires_at,j.salary_max,j.salary_min,j.currency,j.dedupe_key,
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
 where status='active' and source <> 'careersphere-sample' and (expires_at is null or expires_at>now()) and source_url ~ '^https?://'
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
 select distinct on (dedupe_key) id, posted_at, expires_at, salary_max, salary_min, currency,
   km, matches, title_match from eligible
 where (not f?'workMode' or mode=f->>'workMode') and (not f?'sector' or sector=f->>'sector')
 and (not f?'experienceLevel' or experience=f->>'experienceLevel')
 and (f->>'region' is distinct from 'near-me' or (km is not null and (not f?'radiusKm' or km<=(f->>'radiusKm')::float)))
 order by dedupe_key,posted_at desc,id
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
