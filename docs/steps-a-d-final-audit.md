# CareerSphere — Steps A, B, C & D Final Consolidated Audit

Date: `2027-01-01`
Branch: `codex/testing` (baseline before audit: `85e6e2c`)
Testing URL: `http://localhost:3001` (`http://localhost:3000` untouched)
Local Supabase: `http://127.0.0.1:54321` (Colima context `colima-careersphere`)

## Executive Summary

| Step | Requirements | Passed | Fixed | Remaining | Blocked | Final Status |
|---|---:|---:|---:|---:|---:|---|
| **A** — Intelligent Job Discovery & Verification | 22 | 12 | 0 | 6 (external/taxonomy) | 4 (credentials/exact-only PINs) | **PARTIAL** (complete with external dependencies) |
| **B** — Job Compatibility Analysis | 8 | 8 | 0 | 0 | 0 | **PASS** (verified locally; E2E & unit covered) |
| **C** — Advanced Search, Filtering & Performance | 10 | 10 | 0 | 0 | 0 | **PASS** (warm P95 strictly `< 500 ms` across all 3 workloads) |
| **D** — Employer Intelligence & Company Insights | 12 | 9 | 2 | 0 | 1 (built-in browser `execute_url` prompt) | **PARTIAL** (fixed & E2E verified; built-in browser approval pending) |

> **Honesty note:** No false `PASS` is claimed. Built-in browser interactive verification in this session was `BLOCKED` by a 60s timeout on the `execute_url "localhost:3001"` permission prompt. Per [TESTING_RULES.md](TESTING_RULES.md), automated Playwright evidence is reported separately from built-in browser checks.

---

## Bugs Discovered & Fixed Across Steps A–D

1. **Step D — Silent Groq AI fallback in `employerAnalysis` (`85e6e2c`):**
   - File: `src/lib/jobs/employer-intelligence.js` (line 129).
   - Cause: `maxOutputTokens: 120` caused Groq's `openai/gpt-oss-120b` reasoning model to exhaust its budget on `130` reasoning tokens before emitting JSON, returning HTTP `400 json_validate_failed` and silently falling back to `method: "rules"`.
   - Fix: Raised `maxOutputTokens` to `512` and tightened the system prompt to `Return only JSON {"ids":[...]}.`.
   - Verification: Live `POST /api/jobs/employers` (`action: "analysis"`) returned HTTP `200`, `method: "ai"`, grounded matching skills (`["AI Sales"]`), `skillsToExplore: ["APIs"]`, `experience: ["Account Executive"]`, and 3 grounded interview prompts.
2. **Step D — Strict-mode alert selector collision in E2E (`06bf174`):**
   - File: `e2e/job-employers.spec.js` (line 91).
   - Cause: `management.getByRole("alert")` matched both the employer error banner and Next.js's `#__next-route-announcer__`.
   - Fix: Narrowed selector to `management.getByRole("alert").filter({ hasText: "unverified" })`.
   - Verification: `e2e/job-employers.spec.js` passed (`1 passed, 1 skipped (STEP_D_LIVE!=1)`).

---

## Database & Security Audit (Local Supabase)

- **RLS Coverage:** **21/21** `job*` tables in `public` have Row Level Security enabled (`rowsecurity = true`).
- **RPC Least Privilege:** **0** service-only RPCs (`job_search_context`, `save_job_employer`, `claim_job_employers`, `claim_employer_analysis`, `job_preview_profile_snapshot`) are granted to `anon` or `authenticated`.
- **Private Route Indexing Protection:** Both `src/app/candidate/layout.js` and `src/app/admin/layout.js` declare `robots: { index: false, follow: false }`.
- **Catalog Snapshot (13 sources, 21,559 total rows):**
  - `pending`: `21,409`
  - `government`: `147` (JobTech)
  - `employer`: `3` (Greenhouse `1`, Ashby `1`, Lever `1`)
  - `job_employers`: `1` (`Stripe`, `status = verified`)
- **India Post Coordinates (`job_india_postal_codes`):**
  - Total PINs: **`19,300`**
  - Geocoded (`lat IS NOT NULL`): **`19,290`**
  - Exact-only (`lat IS NULL`): **`10`** (`141011`, `201317`, `335705`, `464776`, `500025`, `500109`, `743356`, `900056`, `900099`, `999999` — 3 military + 7 unsupported civilian codes).

---

## Step C Performance Comparison (`scripts/benchmark-job-board.mjs`)

Three independent warm runs of **50 measured sequential requests** each on `http://localhost:3001` (identical `signature` hashes verified; 2 warm-ups excluded per workload):

| Workload | Requests | First (ms) | Median (ms) | P95 (ms) | Max (ms) | Cache Hits | Result |
|---|---:|---:|---:|---:|---:|---:|---|
| `recommendations` | 50 | `292` | **`30.5`** | **`55`** | `59` | `50/50` | **PASS** (< 500 ms P95) |
| `keyword-and-salary` | 50 | `135` | **`29.0`** | **`43`** | `44` | `50/50` | **PASS** (< 500 ms P95) |
| `dated-and-nearby` | 50 | `537` | **`93.5`** | **`328`** | `613` | `0/50` | **PASS** (< 500 ms P95) |

*Note: An earlier run executed concurrently with `docker psql` showed a transient `recommendations` outlier (`1,311 ms` P95, `auth` phase `706 ms`). The standalone run immediately dropped to `55 ms` P95. Rolling-date workloads intentionally bypass caching.*

Earlier `POST /api/job-board` independent 3×50 user-isolated run (no 429s):
- `recommendations`: median `30 ms`, P95 `50 ms`, max `75 ms`, `0` failed
- `keyword-and-salary`: median `26 ms`, P95 `54 ms`, max `71 ms`, `0` failed
- `rolling-dates-and-radius`: median `68 ms`, P95 `174 ms`, max `325 ms`, `0` failed

Playwright live `STEP_C_SEARCH_TIMING` during `e2e/job-advanced-search.spec.js`:
- `cold: 531 ms`, `median: 41 ms`, **`p95: 123 ms`**, `maximum: 123 ms`.

---

## Automated Verification Results

| Check | Result | Evidence |
|---|---|---|
| Unit tests (`npm test`) | **PASS** | `180/180` pass, `0` fail, `0` skipped (`1.03s`) |
| TypeScript (`npx tsc --noEmit`) | **PASS** | `0` errors |
| ESLint (`employer-intelligence.js`, `job-employers.spec.js`) | **PASS** | `0` errors, `0` warnings |
| Playwright E2E (`CI=1`) | **PASS** | `e2e/job-advanced-search.spec.js` + `e2e/job-employers.spec.js`: `2 passed, 1 skipped (STEP_D_LIVE!=1)` (`1.9m`) |
| Production build (`CI=true npm run build`) | **PASS** | Compiled in `90s`, TypeScript in `25.1s`, **`142/142` static pages generated** |
| Built-in browser interactive pass | **BLOCKED** | `execute_url "localhost:3001"` permission prompt timed out after 60s waiting for user approval |

---

## 18-Category Audit Summary

| # | Category | Status | Notes |
|---:|---|---|---|
| 1 | Functional correctness | PASS | Steps B/C/D core flows & Step D Groq fix verified; Step A partial for external sources |
| 2 | UI/UX | PARTIAL | Clean layouts verified via Playwright; built-in browser pass pending approval |
| 3 | CSS, spacing, visual consistency | PASS | Semantic CSS tokens preserved; zero overflow in responsive Playwright checks |
| 4 | Desktop/tablet/mobile responsiveness | PASS | `0px` horizontal overflow at `1440x900`, `768x1024`, `390x844` |
| 5 | Frontend implementation | PASS | EmployerProfile, Job Finder, Admin panels all compile and pass E2E |
| 6 | Backend & API functionality | PASS | Auth/rate-limit/validation guards, `200`/`201`/`401`/`409`/`429` verified |
| 7 | Supabase database integration | PASS | 21/21 `job*` tables RLS enabled; 0 exposed service-only RPCs |
| 8 | Admin Portal connectivity | PASS | Employer review, report resolution, blocking/unblocking, search config verified |
| 9 | Auth, authorization & security | PASS | Member→Admin `401`, direct table `42501`, no leaked AI keys |
| 10 | Routing & navigation | PASS | Employer profile, vacancy detail, Job Finder, Admin routes verified |
| 11 | Performance & caching | PASS | All 3 standalone Step C workloads strictly `< 500 ms` P95 (`43–328 ms`) |
| 12 | AI integration & reliability | FIXED | Groq token cap fixed (`120` → `512`); live `method: "ai"` confirmed with safe deterministic fallback |
| 13 | Accessibility | PASS | Labels, roles, keyboard navigation & `alert` semantics verified in E2E |
| 14 | SEO & private-route protection | PASS | `robots: { index: false, follow: false }` on candidate & admin layouts |
| 15 | Browser compatibility | PARTIAL | Chrome Playwright E2E verified; built-in browser awaits `execute_url` approval |
| 16 | Edge cases & error handling | PASS | Duplicate report `409`, unverified vacancy link rejected, expired/pending/blocked excluded |
| 17 | Code quality & production build | PASS | `180/180` unit, `0` TS/ESLint errors, `142/142` production pages built |
| 18 | Regression prevention | PASS | Both Step C and Step D E2E regression specs pass in CI mode |

---

## Remaining External Blockers

1. **Built-in browser permission:** `execute_url "localhost:3001"` timed out waiting for user approval.
2. **Genuine vacancy structured requirements:** Zero genuine verified vacancies currently in local Supabase have finalized non-review structured `requirements` (all 7 populated rows contain `{"requiresReview": true}`; the rest contain `{}`), so eligible-feed block exclusion was verified using controlled fixtures rather than manipulating genuine vacancy records.
3. **Credential-gated job providers:** USAJOBS, Adzuna, Jooble, Freelancer, Upwork, Naukri, NCS, Anubandham, and partner feeds remain disabled pending authorized credentials. `TEACHING_VACANCIES_ENABLED` is not set in `.env.local`.
4. **10 exact-only India Post PINs:** 3 military + 7 unsupported civilian codes out of 19,300.
5. **Hosted Supabase (`fxhyeyrorouhrlzlpbzg`):** Free-tier pause warning requires manual dashboard action (no automated writes performed against hosted Supabase).

## Testing & Merge Instructions

- Local testing URL: `http://localhost:3001`
- No push, merge, deployment, or Step E work was performed.
- When approved, fast-forward merge from your original checkout with:
  ```bash
  git merge --ff-only codex/testing
  ```
