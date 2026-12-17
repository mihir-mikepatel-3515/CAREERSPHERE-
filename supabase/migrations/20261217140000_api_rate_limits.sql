-- Atomic, shared API rate limits. Request identities are SHA-256 hashes only.
create table if not exists public.api_rate_limits (
  key_hash text primary key check (char_length(key_hash) = 64),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create index if not exists api_rate_limits_updated_idx on public.api_rate_limits (updated_at);
alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from anon, authenticated;
grant all on table public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window_start timestamptz;
  v_request_count integer;
begin
  if p_key_hash is null or char_length(p_key_hash) <> 64
    or p_limit < 1 or p_limit > 10000
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into public.api_rate_limits as current_limit (key_hash, window_start, request_count, updated_at)
  values (p_key_hash, v_now, 1, v_now)
  on conflict (key_hash) do update set
    window_start = case
      when current_limit.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then v_now
      else current_limit.window_start
    end,
    request_count = case
      when current_limit.window_start + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then 1
      else current_limit.request_count + 1
    end,
    updated_at = v_now
  returning current_limit.window_start, current_limit.request_count
    into v_window_start, v_request_count;

  return query select
    v_request_count <= p_limit,
    case when p_limit > v_request_count then p_limit - v_request_count else 0 end,
    v_window_start + pg_catalog.make_interval(secs => p_window_seconds);
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
