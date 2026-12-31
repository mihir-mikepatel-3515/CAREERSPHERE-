create extension if not exists postgis with schema extensions;

-- Shared verification evidence and explicitly selected, private career-profile preferences.
alter table public.jobs
  add column if not exists first_seen_at timestamptz,
  add column if not exists last_synced_at timestamptz,
  add column if not exists original_posted_at timestamptz,
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('employer','government','cross-verified','admin-reviewed','pending','conflicting','expired','suspicious','rejected')),
  add column if not exists last_verified_at timestamptz,
  add column if not exists closed_at timestamptz,
  add column if not exists apply_url text,
  add column if not exists employer_url text,
  add column if not exists canonical_url text,
  add column if not exists requirements jsonb not null default '{}',
  add column if not exists source_content jsonb not null default '{}';

create table if not exists public.job_verification_history (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs on delete cascade,
  reviewer_id uuid references auth.users on delete set null,
  decision text not null,
  note text not null,
  created_at timestamptz not null default now()
);
alter table public.job_verification_history enable row level security;
revoke all on public.job_verification_history from anon, authenticated;
grant all on public.job_verification_history to service_role;
grant usage, select on sequence public.job_verification_history_id_seq to service_role;

create or replace function public.review_job_intelligence(p_id uuid, p_actor uuid, p_revision timestamptz, p_patch jsonb, p_note text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.jobs set
    verification_status = p_patch->>'verification_status',
    last_verified_at = now(),
    updated_at = now(),
    original_posted_at = coalesce((p_patch->>'original_posted_at')::timestamptz,original_posted_at),
    apply_url = coalesce(p_patch->>'apply_url',apply_url),
    canonical_url = coalesce(p_patch->>'canonical_url',canonical_url),
    requirements = coalesce(p_patch->'requirements',requirements),
    status = coalesce(p_patch->>'status',status),
    closed_at = coalesce((p_patch->>'closed_at')::timestamptz,closed_at)
  where id=p_id and updated_at=p_revision;
  if not found then return false; end if;
  insert into public.job_verification_history(job_id,reviewer_id,decision,note)
    values(p_id,p_actor,p_patch->>'verification_status',p_note);
  return true;
end $$;
revoke all on function public.review_job_intelligence(uuid,uuid,timestamptz,jsonb,text) from public,anon,authenticated;
grant execute on function public.review_job_intelligence(uuid,uuid,timestamptz,jsonb,text) to service_role;

create table if not exists public.job_translations (
  job_id uuid primary key references public.jobs on delete cascade,
  source_fingerprint text not null,
  source_language text not null,
  title text,
  description text,
  state text not null check (state in ('processing','translated','failed')),
  attempt_at timestamptz not null default now()
);
alter table public.job_translations enable row level security;
revoke all on public.job_translations from anon, authenticated;
grant all on public.job_translations to service_role;

create or replace function public.claim_job_translation()
returns table (job_id uuid, title text, description text, fingerprint text, language text)
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(40419, 3);
  return query
  with candidate as (
    select j.id, j.title, j.source_content->>'description' as original,
      md5(j.source_content::text) as fingerprint, j.source_content->>'language' as language
    from public.jobs j
    left join public.job_translations t on t.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.source='jobtech' and j.source_content->>'language'='sv'
      and (t.job_id is null or (t.state<>'processing' and t.source_fingerprint<>md5(j.source_content::text))
        or (t.state='failed' and t.attempt_at<now()-interval '24 hours')
        or (t.state='processing' and t.attempt_at<now()-interval '5 minutes'))
    order by j.last_synced_at desc nulls last, j.id limit 1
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

create index if not exists jobs_verified_recent_idx on public.jobs (original_posted_at desc, id)
  where status = 'active' and verification_status in ('employer','government','cross-verified','admin-reviewed')
    and closed_at is null;
create index if not exists jobs_verified_status_idx on public.jobs (verification_status, id);
create index if not exists jobs_canonical_url_idx on public.jobs (canonical_url) where canonical_url is not null;

create table if not exists public.job_matching_settings (
  singleton boolean primary key default true check (singleton),
  settings jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists public.job_matching_history (
  revision bigint primary key,
  settings jsonb not null,
  changed_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

do $$ begin
  if not exists (select from pg_constraint where conrelid='public.career_profiles'::regclass and conname='career_profiles_id_owner_key') then
    alter table public.career_profiles add constraint career_profiles_id_owner_key unique (id,user_id);
  end if;
end $$;
create table if not exists public.job_preferences (
  profile_id uuid primary key,
  user_id uuid not null,
  preferences jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  foreign key (profile_id,user_id) references public.career_profiles (id,user_id) on delete cascade
);
alter table public.job_preferences enable row level security;
alter table public.job_matching_settings enable row level security;
alter table public.job_matching_history enable row level security;
revoke all on public.job_preferences, public.job_matching_settings, public.job_matching_history from anon, authenticated;
grant select,insert,update on public.job_preferences to authenticated;
grant all on public.job_preferences, public.job_matching_settings, public.job_matching_history to service_role;
drop policy if exists job_preferences_owner on public.job_preferences;
create policy job_preferences_owner on public.job_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.set_job_matching_settings(p_settings jsonb, p_actor uuid, p_expected bigint)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare next_revision bigint;
begin
  perform pg_advisory_xact_lock(40419, 2);
  if coalesce((select revision from public.job_matching_settings where singleton), 0) <> p_expected then
    return null;
  end if;
  insert into public.job_matching_settings as state (singleton,settings) values (true,p_settings)
  on conflict (singleton) do update set settings = excluded.settings, revision = state.revision+1, updated_at = now()
  returning revision into next_revision;
  insert into public.job_matching_history(revision,settings,changed_by) values(next_revision,p_settings,p_actor);
  return next_revision;
end $$;
revoke all on function public.set_job_matching_settings(jsonb,uuid,bigint) from public,anon,authenticated;
grant execute on function public.set_job_matching_settings(jsonb,uuid,bigint) to service_role;

create or replace function public.discover_verified_jobs(f jsonb, cities jsonb, start_at int default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
with eligible as (
 select j.id,j.original_posted_at as posted_at,j.expires_at,j.salary_max,j.salary_min,j.currency,
 coalesce(canonical_url, id::text) as vacancy_key,
 case verification_status when 'employer' then 0 when 'government' then 0 when 'cross-verified' then 1 else 2 end as verification_priority,
 coalesce(j.requirements->>'workplace', case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end) as mode,
 case when j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end as sector,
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
 from public.jobs j
 where status='active' and source not in ('careersphere-sample','careersphere') and closed_at is null
 and verification_status in ('employer','government','cross-verified','admin-reviewed')
 and original_posted_at between now() - make_interval(days => (f->>'maximumAge')::integer) and now()
 and last_verified_at between now() - case when original_posted_at < now() - interval '14 days' then interval '3 days' else interval '7 days' end and now()
 and (not f?'verificationStatus' or verification_status=f->>'verificationStatus')
 and (not f?'title' or strpos(lower(title),lower(f->>'title'))>0)
 and (not f?'employer' or strpos(lower(company),lower(f->>'employer'))>0)
 and (not f?'country' or lower(country)=lower(f->>'country'))
 and (not f?'state' or lower(state)=lower(f->>'state'))
 and (not f?'city' or lower(city)=lower(f->>'city')) and (expires_at is null or expires_at>now()) and source_url ~ '^https?://'
 and case f->>'region' when 'gujarat' then lower(state)='gujarat' or location_text ~* '\mgujarat\M' or cities->lower(city)->>'state'='Gujarat' and (country is null or lower(country) in ('india','in',lower(city)))
 when 'india' then lower(country) in ('india','in') or location_text ~* '\mindia\M' or lower(state)='gujarat' else true end
 and (not f?'location' or lower(f->>'location') in (lower(city),lower(state),lower(country),lower(location_text),lower(cities->lower(city)->>'district')))
 and (not f?'district' or lower(cities->lower(city)->>'district')=lower(f->>'district') or lower(city)=lower(f->>'district'))
 and (not f?'q' or strpos(lower(concat_ws(' ',title,company,category,array_to_string(skills,' '),snippet)),lower(f->>'q'))>0 or search @@ plainto_tsquery('english',f->>'q'))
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
 jsonb_build_object('km',r.km,'mode',
 coalesce(j.requirements->>'workplace', case when j.remote then 'remote' when concat_ws(' ',j.location_text,j.snippet) ~* '\mhybrid\M' then 'hybrid' else 'on-site' end), 'translation', case when t.state='translated' then jsonb_build_object('title',t.title,'description',t.description,'originalTitle',j.title,'originalDescription',j.source_content->>'description','language',t.source_language) end, 'sector',
 case when j.source='government' or j.source_url ~* '^https?://([a-z0-9-]+\.)*(gov|nic)\.in(/|$)' then 'government' else 'private' end,'experience',
 case when j.title ~* '\m(iti|diploma|apprentice|trainee)\M' then 'diploma-iti'
 when j.title ~* '\m(fresher|entry.level|graduate|intern|internship)\M' then 'fresher'
 when j.title ~* '\m(senior|lead|principal|staff|architect|head|director|manager)\M' then 'senior'
 when j.title ~* '\m(junior|jr|associate)\M' then 'junior'
 when j.snippet ~* '(mid.level|2.5 years|3[+] years)' then 'mid' end) order by r.pos),'[]'::jsonb)
from ranked r join public.jobs j using(id)
left join public.job_translations t on t.job_id=j.id and t.source_fingerprint=md5(j.source_content::text)
$$;
revoke all on function public.discover_verified_jobs(jsonb,jsonb,int) from public,anon,authenticated;
grant execute on function public.discover_verified_jobs(jsonb,jsonb,int) to service_role;

create or replace function public.set_job_ingestion_evidence()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.last_synced_at is not null then
    new.first_seen_at := coalesce(new.first_seen_at, new.last_synced_at);
  end if;
  if tg_op='UPDATE' then
    new.first_seen_at := coalesce(old.first_seen_at, new.first_seen_at);
    if old.closed_at is not null or old.verification_status in ('rejected','suspicious','expired','conflicting') then
      new.verification_status := old.verification_status;
      new.closed_at := old.closed_at;
      new.last_verified_at := old.last_verified_at;
    elsif old.verification_status in ('admin-reviewed','cross-verified') and new.verification_status='pending'
      and old.source_content=new.source_content and old.apply_url is not distinct from new.apply_url then
      new.verification_status := old.verification_status;
      new.last_verified_at := old.last_verified_at;
      new.requirements := old.requirements;
      new.original_posted_at := coalesce(new.original_posted_at,old.original_posted_at);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists job_ingestion_evidence on public.jobs;
create trigger job_ingestion_evidence before insert or update of last_synced_at on public.jobs
for each row execute function public.set_job_ingestion_evidence();
