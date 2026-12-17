-- Claim due sync units atomically across concurrent cron invocations.
create or replace function public.claim_sync_queue(p_limit integer default 4)
returns setof public.sync_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with due as (
    select q.id
    from public.sync_queue as q
    where (q.status = 'queued' and q.run_after <= now())
       or (q.status = 'processing' and q.updated_at < now() - interval '3 minutes')
    order by q.run_after asc, q.created_at asc
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 4), 10))
  )
  update public.sync_queue as q
  set status = 'processing', attempts = q.attempts + 1, updated_at = now()
  from due
  where q.id = due.id
  returning q.*;
end;
$$;

revoke all on function public.claim_sync_queue(integer) from public, anon, authenticated;
grant execute on function public.claim_sync_queue(integer) to service_role;
