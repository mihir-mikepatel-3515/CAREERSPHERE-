#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

check_local_supabase() {
  if [[ ! -f .env.local ]]; then
    echo "ERROR: .env.local not found in $ROOT_DIR" >&2
    exit 1
  fi
  local sb_url
  sb_url="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' .env.local | head -n 1 | cut -d= -f2- || true)"
  if [[ "$sb_url" != "http://127.0.0.1:54321" && "$sb_url" != "http://localhost:54321" ]]; then
    echo "REFUSED: NEXT_PUBLIC_SUPABASE_URL ($sb_url) is not local Supabase (http://127.0.0.1:54321)." >&2
    exit 1
  fi
}

status() {
  echo "=== CareerSphere Dev Server Status ($ROOT_DIR) ==="
  for port in 3000 3001 54321; do
    if lsof -iTCP:"$port" -sTCP:LISTEN -P -n >/dev/null 2>&1; then
      echo "Port $port: LISTENING"
      lsof -iTCP:"$port" -sTCP:LISTEN -P -n | tail -n +2
    else
      echo "Port $port: free"
    fi
  done
}

start_server() {
  local name="$1"
  local port="$2"
  local dist_dir="$3"
  check_local_supabase
  if lsof -iTCP:"$port" -sTCP:LISTEN -P -n >/dev/null 2>&1; then
    echo "REFUSED: Port $port is already in use. Stop it manually or inspect with: bash scripts/dev-servers.sh status" >&2
    exit 1
  fi
  echo "Starting CareerSphere ($name) on http://localhost:$port (distDir=$dist_dir)"
  NEXT_DIST_DIR="$dist_dir" \
  NEXT_PUBLIC_APP_URL="http://localhost:$port" \
  CAREERSPHERE_BASE_URL="http://localhost:$port" \
  E2E_BASE_URL="http://localhost:$port" \
  exec npm run dev -- --port "$port" --hostname localhost
}

case "${1:-status}" in
  status)
    status
    ;;
  start-agent)
    start_server "Agent Server" 3001 ".next"
    ;;
  start-manual)
    start_server "Manual Server" 3000 ".next-manual"
    ;;
  *)
    echo "Usage: bash scripts/dev-servers.sh {status|start-agent|start-manual}" >&2
    exit 1
    ;;
esac
