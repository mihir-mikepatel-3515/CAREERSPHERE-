create table public.support_requests (
 id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
 name text not null, email text not null, topic text not null, message text not null,
 state text not null default 'open' check(state in ('open','reviewing','resolved')),
 note text not null default '', updated_at timestamptz not null default now()
);
create index support_recent on public.support_requests(created_at desc);
create table public.studio_updates (
 id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
 title text not null, body text not null, published boolean not null default false
);
create table public.operations_log (
 id bigint generated always as identity primary key, created_at timestamptz not null default now(),
 actor uuid, action text not null, target text not null
);
create index operations_recent on public.operations_log(created_at desc);
alter table public.support_requests enable row level security;
alter table public.studio_updates enable row level security;
alter table public.operations_log enable row level security;
revoke all on public.support_requests,public.studio_updates,public.operations_log from public, anon, authenticated;
grant select, insert, update on public.support_requests, public.studio_updates to service_role;
grant select, insert on public.operations_log to service_role;
grant select on public.studio_updates to authenticated;
create policy published on public.studio_updates for select to authenticated using(published);
create function public.platform_overview() returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
 'databaseBytes',pg_database_size(current_database()),
 'indexBytes',pg_indexes_size('public.jobs'::regclass),
 'applications',(select count(*) from public.applications),
 'saved',(select count(*) from public.saved_jobs),
 'members',(select count(*) from public.profiles),
 'storageFiles',(select count(*) from storage.objects),
 'storageBytes',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects),
 'tickets',(select count(*) from public.support_requests where state<>'resolved'),
 'sources',(select jsonb_object_agg(source,n) from (select source,count(*) n from public.jobs where status='active' and (expires_at is null or expires_at>now()) group by source) j),
 'statuses',(select jsonb_object_agg(status,n) from (select status,count(*) n from public.applications group by status) a),
 'assets',(select jsonb_object_agg(kind,n) from (select case when data_key like 'careersphere-profile-%' then 'Profiles' when data_key ilike '%resume%' then 'Resume collections' when data_key ilike '%letter%' then 'Letter collections' when data_key ilike '%portfolio%' then 'Portfolio collections' else 'Other' end kind,count(*) n from public.user_data group by 1) d),
 'registrations',(select jsonb_object_agg(registration_day,n) from (select created_at::date as registration_day,count(*) n from public.profiles where created_at>now()-interval '30 days' group by 1) t)
);
$$;
revoke all on function public.platform_overview() from public,anon,authenticated;
grant execute on function public.platform_overview() to service_role;

-- Application package and owner-only status history
alter table public.applications add column portfolio_url text, add column follow_up_at date;
create table public.application_events (
 id bigint generated always as identity primary key,
 application_id uuid not null references public.applications(id) on delete cascade,
 created_at timestamptz not null default now(), status text not null
);
create index application_timeline on public.application_events(application_id,created_at);
alter table public.application_events enable row level security;
revoke all on public.application_events from public,anon,authenticated;
grant select on public.application_events to authenticated;
create policy owner_history on public.application_events for select to authenticated using
 (exists(select 1 from public.applications a where a.id=application_id and a.user_id=(select auth.uid())));
create function public.log_application_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or old.status is distinct from new.status then
   insert into public.application_events(application_id,status) values(new.id,new.status);
 end if;
 return new;
end;
$$;
revoke all on function public.log_application_event() from public,anon,authenticated;
create trigger log_application_event after insert or update of status on public.applications for each row execute function public.log_application_event();

-- Query-time cross-source dedupe and keyset job search. Safe to apply repeatedly.
create or replace function public.search_jobs(
  p_q text default null,
  p_location text default null,
  p_remote boolean default null,
  p_job_type text default null,
  p_category text default null,
  p_source text default null,
  p_days integer default null,
  p_skills text[] default '{}'::text[],
  p_salary_min numeric default null,
  p_salary_max numeric default null,
  p_sort text default 'newest',
  p_cursor jsonb default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, extensions
as $$
declare
  v_total bigint := 0;
  v_estimated bigint := 0;
  v_page jsonb := '[]'::jsonb;
  v_jobs jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next jsonb := null;
begin
  if p_sort not in ('newest', 'relevance', 'salary') then
    raise exception 'Invalid job sort';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid job page size';
  end if;

  with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then (case when p_location is null and concat_ws(' ',j.state,j.city,j.location_text) ~* '\m(Gujarat|Ahmedabad|Surat|Vadodara|Rajkot|Gandhinagar|Navsari|Vapi|Bharuch|Anand|Jamnagar)\M' then 1 else 0 end)::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active' and (j.expires_at is null or j.expires_at>now())
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%')
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or exists(select 1 from unnest(j.skills) skill where lower(skill)=any(p_skills)))
      and (p_salary_min is null or coalesce(j.salary_max, j.salary_min, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(j.salary_min, j.salary_max, 0) <= p_salary_max)
  ), deduplicated as (
    select * from matched where duplicate_rank = 1
  )
    select count(*) into v_total from deduplicated;
    v_estimated := v_total;
  with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then (case when p_location is null and concat_ws(' ',j.state,j.city,j.location_text) ~* '\m(Gujarat|Ahmedabad|Surat|Vadodara|Rajkot|Gandhinagar|Navsari|Vapi|Bharuch|Anand|Jamnagar)\M' then 1 else 0 end)::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active' and (j.expires_at is null or j.expires_at>now())
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%')
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or exists(select 1 from unnest(j.skills) skill where lower(skill)=any(p_skills)))
      and (p_salary_min is null or coalesce(j.salary_max, j.salary_min, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(j.salary_min, j.salary_max, 0) <= p_salary_max)
  ), deduplicated as (
    select * from matched where duplicate_rank = 1
  ), after_cursor as (
    select * from deduplicated d
    where p_cursor is null or
      (p_sort = 'newest' and (d.posted_at, d.id) < ((p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid)) or
      (p_sort = 'salary' and (d.salary_score, d.posted_at, d.id) < ((p_cursor ->> 'salary')::numeric, (p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid)) or
      (p_sort = 'relevance' and (d.relevance_score, d.posted_at, d.id) < ((p_cursor ->> 'relevance')::real, (p_cursor ->> 'postedAt')::timestamptz, (p_cursor ->> 'id')::uuid))
  ), ordered as (
    select * from after_cursor
    order by
      case when p_sort = 'salary' then salary_score end desc,
      case when p_sort = 'relevance' then relevance_score end desc,
      posted_at desc, id desc
    limit p_limit + 1
  )
  select coalesce(jsonb_agg(to_jsonb(ordered) - 'search'), '[]'::jsonb)
    into v_page from ordered;

  v_has_more := jsonb_array_length(v_page) > p_limit;
  if v_has_more then
    v_page := (select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb)
      from jsonb_array_elements(v_page) with ordinality where ordinality <= p_limit);
    v_next := jsonb_build_object(
      'postedAt', v_page -> (p_limit - 1) ->> 'posted_at',
      'id', v_page -> (p_limit - 1) ->> 'id',
      'salary', v_page -> (p_limit - 1) ->> 'salary_score',
      'relevance', v_page -> (p_limit - 1) ->> 'relevance_score'
    );
  end if;

  select coalesce(jsonb_agg(value - 'relevance_score' - 'salary_score' - 'duplicate_rank' order by ordinality), '[]'::jsonb)
    into v_jobs from jsonb_array_elements(v_page) with ordinality;

  return jsonb_build_object(
    'jobs', v_jobs,
    'total', v_total,
    'estimatedTotal', v_estimated,
    'nextCursor', v_next
  );
end;
$$;

revoke all on function public.search_jobs(text, text, boolean, text, text, text, integer, text[], numeric, numeric, text, jsonb, integer) from public;
grant execute on function public.search_jobs(text, text, boolean, text, text, text, integer, text[], numeric, numeric, text, jsonb, integer) to anon, authenticated;
