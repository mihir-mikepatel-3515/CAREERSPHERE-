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
  v_has_filters boolean;
begin
  if p_sort not in ('newest', 'relevance', 'salary') then
    raise exception 'Invalid job sort';
  end if;
  if p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid job page size';
  end if;

  v_has_filters := coalesce(nullif(btrim(p_q), '') is not null, false)
    or coalesce(nullif(btrim(p_location), '') is not null, false)
    or p_remote is not null or p_job_type is not null or p_category is not null
    or p_source is not null or p_days is not null
    or cardinality(coalesce(p_skills, '{}'::text[])) > 0
    or p_salary_min is not null or p_salary_max is not null;

  if v_has_filters then
    with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then 0::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active'
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%' or
        extensions.similarity(lower(coalesce(j.city, '')), lower(btrim(p_location))) > 0.15 or
        extensions.similarity(lower(coalesce(j.location_text, '')), lower(btrim(p_location))) > 0.15)
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or j.skills && p_skills)
      and (p_salary_min is null or coalesce(j.salary_max, j.salary_min, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(j.salary_min, j.salary_max, 0) <= p_salary_max)
  ), deduplicated as (
    select * from matched where duplicate_rank = 1
  )
    select count(*) into v_total from deduplicated;
    v_estimated := v_total;
  else
    select greatest(0, reltuples::bigint) into v_estimated
    from pg_class where oid = 'public.jobs'::regclass;
    v_total := v_estimated;
  end if;

  with matched as (
    select j.*,
      case when nullif(btrim(p_q), '') is null then 0::real
        else ts_rank(j.search, websearch_to_tsquery('english', p_q)) end as relevance_score,
      coalesce(j.salary_max, j.salary_min, 0)::numeric as salary_score,
      row_number() over (
        partition by j.dedupe_key
        order by j.featured desc, j.posted_at desc, j.id
      ) as duplicate_rank
    from public.jobs j
    where j.status = 'active'
      and (nullif(btrim(p_q), '') is null or j.search @@ websearch_to_tsquery('english', p_q))
      and (nullif(btrim(p_location), '') is null or
        lower(coalesce(j.city, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.state, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.country, '')) like '%' || lower(btrim(p_location)) || '%' or
        lower(coalesce(j.location_text, '')) like '%' || lower(btrim(p_location)) || '%' or
        extensions.similarity(lower(coalesce(j.city, '')), lower(btrim(p_location))) > 0.15 or
        extensions.similarity(lower(coalesce(j.location_text, '')), lower(btrim(p_location))) > 0.15)
      and (p_remote is null or j.remote = p_remote)
      and (p_job_type is null or j.job_type = p_job_type)
      and (p_category is null or lower(j.category) = lower(p_category))
      and (p_source is null or lower(j.source) = lower(p_source))
      and (p_days is null or j.posted_at >= now() - make_interval(days => p_days))
      and (cardinality(coalesce(p_skills, '{}'::text[])) = 0 or j.skills && p_skills)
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
  select coalesce(jsonb_agg(to_jsonb(ordered)), '[]'::jsonb)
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
