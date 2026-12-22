# CareerSphere — Antigravity Development Environment

Last verified: 2026-12-19

## 1. Repository & Worktree Layout

- **Remote (`origin`):** `https://github.com/mihir-mikepatel-3515/CAREERSPHERE-.git`
- **Active Development Worktree (Antigravity):**
  - Path: `/Users/mihirpatel/.codex/worktrees/testing/careersphere-codex`
  - Branch: `codex/testing` (HEAD: `b9eb9bd`)
  - Database: **Local disposable Supabase** (`http://127.0.0.1:54321`, health `200 OK`)
  - Env URLs: `NEXT_PUBLIC_APP_URL`, `CAREERSPHERE_BASE_URL`, `E2E_BASE_URL` = `http://localhost:3001`
  - Uncommitted changes preserved as of setup: 16 modified files, 1 deleted (`src/notes.txt`), 5 untracked items.
- **Original Checkout (Protected — Do Not Modify Without Approval):**
  - Path: `/Users/mihirpatel/codebiz/10december/careersphere_complete_build-1.48`
  - Branch: `careersphere-demo` (HEAD: `35b6184`, tracks `origin/careersphere-demo`)
  - Database: **Hosted Supabase** (`https://fxhyeyrorouhrlzlpbzg.supabase.co`)
  - Status: Clean except untracked `supabase/.temp/`
- **Other Branches:**
  - `main` (protected, tracks `origin/main`)
  - `feat/job-cv-to-builder`
  - `feat/navbar-user-dropdown`
- **Other Worktrees:** 5 prunable detached-HEAD worktrees under `~/.local/share/kilo/worktree-pool/`.

## 2. Tech Stack Summary

- **Framework:** Next.js `16.5.0` (App Router, `cacheComponents: true`, `partialPrefetching: true`)
- **UI:** React `19.3.1`, `lucide-react`, `motion`
- **Package Manager:** `npm` (`package-lock.json`)
- **Database / Auth / Storage:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Validation:** `zod`
- **Error Monitoring:** `@sentry/nextjs`
- **Testing:** Node built-in test runner (`npm test`), Playwright (`npm run test:e2e`), ESLint (`npm run lint`)
- **Deployment Target:** Vercel (`vercel.json`)

## 3. Current Localhost Servers & Database Safety

| Port | Status | Running PID | Working Directory | Branch | Supabase Target |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `3000` | `200 OK` | `18167` | `/Users/mihirpatel/codebiz/10december/careersphere_complete_build-1.48` | `careersphere-demo` | Hosted (`fxhyeyrorouhrlzlpbzg.supabase.co`) |
| `3001` | `200 OK` | `18144` | `/Users/mihirpatel/.codex/worktrees/testing/careersphere-codex` | `codex/testing` | Local (`http://127.0.0.1:54321`) |
| `54321` | `200 OK` | `18368` | Local Supabase (Colima) | — | Disposable local instance |

> **Important Safety Note:**
> Port `3000` is currently running the original checkout (`careersphere-demo`) connected to **hosted Supabase**. It was **not** stopped or modified during setup because existing `AGENTS.md` rules and safety rules prohibit terminating unrelated running servers or modifying the original checkout without approval.
>
> Automated write-based testing MUST only target the local Supabase instance (`http://127.0.0.1:54321`).

## 4. Antigravity Terminal Plan

- **Terminal 1 — Agent Server:** `http://localhost:3000` (intended for `codex/testing` + Google Chrome once approved to replace PID `18167`)
- **Terminal 2 — Manual Server:** `http://localhost:3001` (currently running `codex/testing` + Mozilla Firefox)
- **Terminal 3 — Git, Build, Testing & Maintenance:** `git`, `npm test`, `npm run lint`, `npm run build`, `npx playwright test`

## 5. Safe Server & Verification Commands

Use the helper script at `scripts/dev-servers.sh`:

```bash
# Check ports 3000, 3001, and local Supabase health
bash scripts/dev-servers.sh status

# Start agent server (Port 3000) from codex/testing (checks that port is free & Supabase is local)
bash scripts/dev-servers.sh start-agent

# Start manual server (Port 3001) from codex/testing
bash scripts/dev-servers.sh start-manual
```

Standard verification commands:

```bash
npm run lint
npm test
npm run build
E2E_BASE_URL=http://localhost:3001 npm run test:e2e
CAREERSPHERE_BASE_URL=http://localhost:3001 npm run test:smoke
```

## 6. Local Supabase Audit (Verified 2026-12-19)

- **Endpoint:** `http://127.0.0.1:54321` (health `200 OK`, REST OpenAPI `200 OK`)
- **Tables (18):** `api_rate_limits`, `application_events`, `applications`, `contact_settings`, `job_alert_queue`, `job_categories`, `job_reports`, `jobs`, `operations_log`, `profiles`, `provider_settings`, `saved_jobs`, `saved_searches`, `studio_updates`, `support_requests`, `sync_logs`, `sync_queue`, `user_data`
- **Row counts (sample):** `jobs`: 432, `job_categories`: 12, `profiles`: 3, `applications`: 1, `support_requests`: 1, `studio_updates`: 1, `contact_settings`: 0, `saved_searches`: 0
- **Storage bucket:** `candidate-resumes` (`public: false`, 5 MB limit, PDF/DOC/DOCX)
- **Auth accounts (synthetic only, 0 production users):** 2 member accounts (`@demo.invalid`, confirmed) + 1 admin account (`@example.org`, confirmed)
- **Why port `3000` pointed to hosted Supabase:** PID `18167` on port `3000` was started from `/Users/mihirpatel/codebiz/10december/careersphere_complete_build-1.48`, whose `.env.local` targets `https://fxhyeyrorouhrlzlpbzg.supabase.co`. Port `3001` (PID `18144`) was started from this worktree (`careersphere-codex`), whose `.env.local` targets local Supabase (`http://127.0.0.1:54321`).
- **Chrome CDP status:** Google Chrome (PID `678`) listens on `127.0.0.1:9222` with `DevToolsActivePort` present, but CDP WebSocket connections return `403` (default profile blocks remote debugging without user confirmation). Playwright isolated Chromium works cleanly with zero interference to personal Chrome or Firefox.

## 7. Verification Baseline (2026-12-19)

- `npm run lint`: **PASSED** (0 errors)
- `npm test`: **PASSED** (19/19 unit tests)
- `CAREERSPHERE_BASE_URL=http://localhost:3001 npm run test:smoke`: **PASSED** (10/10 smoke tests)
- `E2E_BASE_URL=http://localhost:3001 npm run test:e2e`: **PASSED** (6 passed, 1 skipped — authenticated flow skips unless `E2E_EMAIL`/`E2E_PASSWORD` env vars are provided)
- `npm run build`: **Deferred** while `localhost:3001` dev server shares `.next/` to avoid disrupting the running server.

## 8. Pending Configuration / Decisions

1. **Port 3000 Switchover (Awaiting Approval):** Confirm whether to stop the existing `careersphere_complete_build-1.48` server on port `3000` (PID `18167`, hosted Supabase) and start a `codex/testing` server on port `3000` backed by local Supabase (`127.0.0.1:54321`).
2. **Dual `next dev` Build Directory Isolation:** Running two `next dev` instances simultaneously from `careersphere-codex` requires wiring `NEXT_DIST_DIR` into `next.config.mjs` (deferred so the active port `3001` server is not restarted).
3. **Uncommitted Work in `codex/testing`:** Preserved untouched; ready to review/commit on request.

## 9. Development Changelog

- **2026-12-19 — Initial Antigravity Environment Setup:**
  - Verified existing worktree layout, Git branches, remotes, and uncommitted changes.
  - Verified database targets (local disposable Supabase on `codex/testing` vs hosted Supabase on `careersphere-demo`).
  - Added `.next-*/` to `.gitignore`.
  - Updated `.agent/rules/careersphere.md` and `AGENTS.md` with persistent Antigravity rules while preserving all existing rules.
  - Added `scripts/dev-servers.sh` and `docs/antigravity-dev-environment.md`.
- **2026-12-19 — Autonomous Execution Standing Approval:**
  - Added standing autonomous execution rule to `.agent/rules/careersphere.md` and `AGENTS.md` covering routine dev, testing, fixing, verification, and local commits while keeping push/merge/deploy/destructive/paid/production-data gates strictly approval-only.
- **2026-12-19 — Full Environment & Local Supabase Verification:**
  - Verified local Supabase schema (18 tables, `candidate-resumes` bucket, 3 synthetic auth users, 432 jobs).
  - Verified `npm run lint`, `npm test` (19/19), `npm run test:smoke` (10/10), and `npm run test:e2e` (6 passed, 1 skipped) against `http://localhost:3001`.
  - Documented root cause of port `3000` hosted Supabase connection and Chrome CDP `403`.
