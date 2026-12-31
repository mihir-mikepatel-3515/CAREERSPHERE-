alter table public.job_verification_history add column evidence jsonb not null default '{}'::jsonb;
create index job_verification_history_source_lookup_idx on public.job_verification_history(job_id,id desc);

create or replace function public.review_job_intelligence(p_id uuid, p_actor uuid, p_revision timestamptz, p_patch jsonb, p_note text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.jobs set
    verification_status = p_patch->>'verification_status',
    last_verified_at = case when p_patch->'preserve_verification'='true'::jsonb then last_verified_at else now() end,
    updated_at = now(),
    expires_at = case when p_patch?'expires_at' then (p_patch->>'expires_at')::timestamptz else expires_at end,
    original_posted_at = coalesce((p_patch->>'original_posted_at')::timestamptz,original_posted_at),
    apply_url = coalesce(p_patch->>'apply_url',apply_url),
    canonical_url = coalesce(p_patch->>'canonical_url',canonical_url),
    requirements = coalesce(p_patch->'requirements',requirements),
    status = coalesce(p_patch->>'status',status),
    closed_at = coalesce((p_patch->>'closed_at')::timestamptz,closed_at)
  where id=p_id and updated_at=p_revision;
  if not found then return false; end if;
  insert into public.job_verification_history(job_id,reviewer_id,decision,note,evidence)
    values(p_id,p_actor,p_patch->>'verification_status',p_note,coalesce(p_patch->'evidence','{}'::jsonb));
  return true;
end $$;
revoke all on function public.review_job_intelligence(uuid,uuid,timestamptz,jsonb,text) from public,anon,authenticated;
grant execute on function public.review_job_intelligence(uuid,uuid,timestamptz,jsonb,text) to service_role;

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
      and old.source_content=new.source_content
      and old.source_url is not distinct from new.source_url
      and old.company is not distinct from new.company
      and old.city is not distinct from new.city
      and old.state is not distinct from new.state
      and old.location_text is not distinct from new.location_text
      and old.skills is not distinct from new.skills
      and old.country is not distinct from new.country
      and old.remote is not distinct from new.remote
      and old.job_type is not distinct from new.job_type
      and old.currency is not distinct from new.currency
      and old.salary_min is not distinct from new.salary_min and old.salary_max is not distinct from new.salary_max
      and (new.original_posted_at is null or old.original_posted_at is not distinct from new.original_posted_at)
      and (old.apply_url is not distinct from new.apply_url or
        (new.apply_url is not distinct from new.source_url and exists (
          select from public.job_verification_history h where h.job_id=old.id and h.decision in ('cross-verified','admin-reviewed')
            and h.evidence->>'url'=old.apply_url
        ))) then
      new.verification_status := old.verification_status;
      new.last_verified_at := old.last_verified_at;
      new.requirements := old.requirements;
      new.original_posted_at := coalesce(new.original_posted_at,old.original_posted_at);
      new.apply_url := old.apply_url;
      new.canonical_url := old.canonical_url;
      new.expires_at := least(old.expires_at,new.expires_at);
    end if;
  end if;
  return new;
end $$;

create or replace function public.claim_corroboration_recheck()
returns table(job_id uuid,link text,attempt_id uuid)
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(40419,5);
  if exists(select from public.job_verification_checks c where c.next_check_at>now()
    and (c.outcome='processing' or c.checked_at>now()-interval '5 seconds')) then return; end if;
  return query
  with candidate as materialized (
    select j.id,j.apply_url from public.jobs j
    left join public.job_verification_checks c on c.job_id=j.id
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.verification_status in ('cross-verified','admin-reviewed')
      and j.last_verified_at<=now()-interval '1 day'
      and (c.next_check_at is null or c.next_check_at<=now())
      and exists (
        select from public.job_verification_history h where h.job_id=j.id and h.decision in ('cross-verified','admin-reviewed')
          and h.evidence->>'provider' in ('smartrecruiters','greenhouse') and h.evidence->>'url'=j.apply_url
      )
    order by j.last_verified_at,j.id limit 1
  ), claimed as (
    insert into public.job_verification_checks as c(job_id,next_check_at,attempt_id,outcome)
      select id,now()+interval '1 minute',gen_random_uuid(),'processing' from candidate
    on conflict on constraint job_verification_checks_pkey do update set
      next_check_at=excluded.next_check_at,attempt_id=excluded.attempt_id,outcome='processing'
    returning c.job_id,c.attempt_id
  )
  select candidate.id,candidate.apply_url,claimed.attempt_id
    from candidate join claimed on claimed.job_id=candidate.id;
end $$;
revoke all on function public.claim_corroboration_recheck() from public,anon,authenticated;
grant execute on function public.claim_corroboration_recheck() to service_role;
