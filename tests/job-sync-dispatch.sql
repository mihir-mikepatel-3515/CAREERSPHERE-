\set ON_ERROR_STOP on
begin;
set local role service_role;
select public.update_job_sync_settings('__schedule__', '{"enabled":true,"paused":true,"intervalMinutes":30,"lastDispatchAt":null}');
do $$
declare
  unit jsonb := '[{"provider":"scheduler-qa","params":{},"minimumMinutes":60}]';
begin
  if public.enqueue_job_sync(unit,true)->>'state' <> 'paused' then raise exception 'paused dispatch ran'; end if;
  if exists(select from public.claim_job_sync_work(array['scheduler-qa'],true)) then raise exception 'paused claim ran'; end if;
  perform public.update_job_sync_settings('scheduler-disabled', '{"enabled":false}');
  if (public.enqueue_job_sync('[{"provider":"scheduler-disabled","params":{},"minimumMinutes":60}]',false)->>'enqueued')::int <> 0 then
    raise exception 'manual dispatch ignored disabled provider';
  end if;
  perform public.update_job_sync_settings('__schedule__', '{"paused":false}');
  if (public.enqueue_job_sync(unit,true)->>'enqueued')::int <> 1 then raise exception 'due dispatch did not enqueue'; end if;
  if public.enqueue_job_sync(unit,true)->>'state' <> 'not-due' then raise exception 'interval ignored'; end if;
  if (public.enqueue_job_sync(unit,false)->>'enqueued')::int <> 0 then raise exception 'manual duplicate'; end if;
  if not exists(select from public.claim_job_sync_work(array['scheduler-qa'],true)) then raise exception 'worker did not claim'; end if;
  if exists(select from public.claim_job_sync_work(array['scheduler-qa'],true)) then raise exception 'duplicate claim'; end if;
  update public.sync_queue set status='complete' where provider='scheduler-qa';
  if (public.enqueue_job_sync(unit,false)->>'enqueued')::int <> 0 then raise exception 'provider interval ignored'; end if;
end $$;
rollback;
begin read only;
set local role anon;
do $$
begin
  if exists(select from public.jobs where expires_at <= now() or source='careersphere-sample') then
    raise exception 'public catalog includes expired or sample listings';
  end if;
  if has_function_privilege('anon','public.enqueue_job_sync(jsonb,boolean)','execute') then
    raise exception 'anonymous role has scheduler access';
  end if;
end $$;
rollback;
