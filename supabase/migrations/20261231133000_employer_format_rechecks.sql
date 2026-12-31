create or replace function public.claim_corroboration_recheck()
returns table(job_id uuid,link text,attempt_id uuid)
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(40419,5);
  if exists(select from public.job_verification_checks c where c.next_check_at>now()
    and (c.outcome='processing' or c.checked_at>now()-interval '5 seconds')) then return; end if;
  return query
  with candidate as materialized (
    select j.id,coalesce(proof.evidence->>'officialLink',j.apply_url) as source_link
    from public.jobs j
    left join public.job_verification_checks c on c.job_id=j.id
    join lateral (
      select h.evidence from public.job_verification_history h
      where h.job_id=j.id and h.decision in ('cross-verified','admin-reviewed')
        and h.evidence->>'provider' in ('smartrecruiters','greenhouse','lever','ashby','jobposting')
      order by h.id desc limit 1
    ) proof on proof.evidence->>'url'=j.apply_url
    where j.status='active' and j.closed_at is null and (j.expires_at is null or j.expires_at>now())
      and j.verification_status in ('cross-verified','admin-reviewed')
      and j.last_verified_at<=now()-interval '1 day'
      and (c.next_check_at is null or c.next_check_at<=now())
    order by j.last_verified_at,j.id limit 1
  ), claimed as (
    insert into public.job_verification_checks as c(job_id,next_check_at,attempt_id,outcome)
      select id,now()+interval '1 minute',gen_random_uuid(),'processing' from candidate
    on conflict on constraint job_verification_checks_pkey do update set
      next_check_at=excluded.next_check_at,attempt_id=excluded.attempt_id,outcome='processing'
    returning c.job_id,c.attempt_id
  )
  select candidate.id,candidate.source_link,claimed.attempt_id
    from candidate join claimed on claimed.job_id=candidate.id;
end $$;
revoke all on function public.claim_corroboration_recheck() from public,anon,authenticated;
grant execute on function public.claim_corroboration_recheck() to service_role;
