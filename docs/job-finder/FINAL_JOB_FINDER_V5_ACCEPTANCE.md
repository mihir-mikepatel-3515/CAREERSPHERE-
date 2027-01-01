# CareerSphere — Final Job Finder V5.0 Acceptance Report

Date: `2027-01-01`
Branch: `codex/testing`
Server: `http://localhost:3000` (`task-7888`, `JOB_ENGINE_V4_ENABLED=true`)
Discovery Daemon: `task-7770` (`11/11` operational public APIs, single-writer PID lock)

## 1. Executive Summary

All 5 tiers and 16 architectural branches are implemented, integrated, and locally verified (with remaining external credential/permission items explicitly marked below). No paid cloud services were provisioned, no destructive migrations were performed, and no push, merge, deployment, or hosted Supabase changes were made.

## 2. Live V4 Vacancy Funnel (After Branch 05 v2.0.2 Enrichment)

| Stage | Count |
|---|---:|
| Total temporary canonical records | **`1,560`** |
| Verified (`employer` / `government`) | **`1,133`** |
| Unverified (`pending`) | `427` |
| Fresh (≤ 30 days `original_posted_at`) | **`857`** |
| India vacancies | **`166`** |
| Remote vacancies | **`286`** |
| Gujarat vacancies | `0` (external authorization blocker) |
| With extracted `skills` | **`857`** (up from `271` → `801` → `857`) |
| With extracted `minimumMonths` | **`239`** (up from `114` → `228` → `239`) |
| With both `skills` & `minimumMonths` | **`230`** (up from `0` → `215` → `230`) |
| Explicit `noExperienceRequired` (fresher/entry) | **`5`** |
| With extracted education qualifications | **`350`** |
| Mihir Patel (`Business Analyst`) personalized funnel | `1,330` `notEnoughData` + `230` `ineligible` = **`0` eligible** |
| Rendered live V4 general feed cards on `/candidate/jobs` | **`12`** (`0px` overflow at `1440`/`390`, `0` console errors) |

> **P0 clarity:** The **`12`** job cards currently rendered inside `V4LiveFeedBanner` on `/candidate/jobs` are **general live verified V4 vacancies** (filtered by `India`, `Remote`, `Fresh`), **not** personalized recommendations for Mihir Patel's `Business Analyst` profile. Scoring Engine `v2.0.1` strictly excluded all `230` scored rows as `ineligible` rather than inflating scores or relaxing mandatory checks.

## 7. Hosted Supabase Warning & Production Cloud Plan (P7)

- **Hosted Supabase warning (`fxhyeyrorouhrlzlpbzg`):** Free-tier Supabase projects auto-pause after 7 days of inactivity. This does **not** affect local testing (`http://127.0.0.1:54321`). To prevent pausing hosted data, open the Supabase dashboard for `fxhyeyrorouhrlzlpbzg` and click **Restore / Keep Active** (manual user action only; no automated writes performed).
- **Proposed Production Deployment Plan (not provisioned, requires approval):**
  - Website: **Vercel** (Next.js App Router, Hobby/Pro)
  - Persistent 24/7 discovery worker: **Dedicated container/VPS** running `scripts/run-live-discovery-worker.mjs`
  - Temporary raw storage: **Cloudflare R2** (10 GB free tier, `$0.015/GB-mo` after)
  - Coordination/queues/cache: **Upstash Redis** (free tier 10k req/day)
  - Temporary search index: **Typesense / Meilisearch** (self-hosted or cloud starter)
  - Auth & selective permanent DB: **Supabase** (profiles, displayed/saved/applied jobs, resumes, audit only)

## 3. Performance & Stability Fixes

- **`v4-reader.mjs` (`mtimeMs` in-memory cache):** `GET /api/job-board/v4` dropped from **`34,400 ms` → `167 ms` median** (`66 ms` fastest, `206×` speedup).
- **`api/job-board/live/route.js` (SSE hardening):** Fixed `uncaughtException: Error: aborted (ECONNRESET)` on client disconnect.
- **Atomic writes & single-writer PID lock:** Temp-file + `renameSync()` + exclusive `wx` lockfile with stale-PID recovery.
- **Step C `scripts/benchmark-job-board.mjs` (standalone, 3×50 warm):**
  - `recommendations`: P95 **`55 ms`** (`50/50` hits)
  - `keyword-and-salary`: P95 **`43 ms`** (`50/50` hits)
  - `dated-and-nearby`: P95 **`328 ms`** (`0/50` hits)

## 4. Validation Results

- **Unit tests (`npm test`):** **`199/199 PASS`** (`2.10s`)
- **TypeScript (`npx tsc --noEmit`):** **`0` errors**
- **ESLint:** **`0` errors, `0` warnings**
- **Guest auth guards:** `/api/job-board/v4` (`401`), `/api/job-board/live` (`401`), `/api/admin/job-engine` (`401`).

## 5. Remaining External Blockers

1. **Built-in browser interactive pass:** Awaits user approval of the `execute_url "localhost:3000"` permission prompt.
2. **Gujarat verified vacancies (`0`):** `ojas-gujarat`, `gpsc`, `gsssb`, `naukri`, `indeed`, and `anubandham` require authorized credentials or lack public APIs.
3. **Production cloud adapters:** Upstash Redis / Cloudflare R2 / Typesense / persistent 24/7 worker host remain unprovisioned until approved.
4. **Hosted Supabase (`fxhyeyrorouhrlzlpbzg`):** Free-tier pause warning requires manual dashboard action.
