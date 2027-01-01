# CareerSphere — Advanced Live Job Engine & Dashboard Header Report

**Branch:** `codex/testing` (worktree: `careersphere-codex`)
**Stack:** Next.js App Router, React, TypeScript, CSS Modules / Semantic Theme Variables, Supabase PostgreSQL (No MongoDB)
**Test Server:** `http://localhost:3001` (`http://localhost:3000` untouched)

---

## 1. Reference Repositories Reviewed

| Repository | Status / Reuse Approach |
|---|---|
| `ever-co/jobs` | Reviewed modular adapter & centralized aggregator patterns; CareerSphere already implements this pattern natively via `src/lib/jobs/providers/index.ts`. |
| `lever/postings-api` | Public JSON postings API pattern already implemented in `src/lib/jobs/providers/employer.ts` (`lever`, `greenhouse`, `ashby`). |
| `NaturalIntelligence/fast-xml-parser` | RSS/XML parsing pattern implemented for `weworkremotely` and configured RSS feeds. |
| `speedyapply/JobSpy`, `apify/crawlee`, `cheeriojs/cheerio` | Reviewed for comparison only. CareerSphere intentionally avoids scraping portals that restrict automated access, CAPTCHAs, or auth walls — providing official external search links instead. |

---

## 2. Existing Modular Provider Adapter Architecture (`src/lib/jobs/`)

CareerSphere already has **22 modular provider adapters** registered in `src/lib/jobs/providers/index.ts`, plus core engine modules (`sync.js`, `sync-core.mjs`, `normalize.js`, `search-core.mjs`, `match-score.mjs`, `staleness.mjs`, `location-priority.mjs`, `gujarat.mjs`, `source-directory.mjs`, `admin.js`, `public.js`).

### Live Provider Adapters (22 Registered)
- **Public / No-Key Live Feeds:** `smartrecruiters`, `remotejobs`, `jobicy`, `jobtech` (Arbetsförmedlingen), `greenhouse`, `lever`, `ashby`, `himalayas`, `remoteok`, `remotive`, `arbeitnow`, `themuse`, `weworkremotely`.
- **Credential / Partner-Gated Adapters:** `adzuna`, `jooble`, `freelancer`, `upwork`, `naukri` (partner feed), `ncs` (National Career Service), `anubandham` (Anubandham Gujarat), `government`, `rss` (configured RSS feeds).

### All 26 Official Portal Directory Sources (`src/lib/jobs/source-directory.mjs`)
- **Gujarat Government (7):** OJAS Gujarat *(auth required / external link)*, GPSC *(external)*, GSSSB *(external)*, GPSSB *(external)*, Anubandham Gujarat *(adapter + link)*, Gujarat High Court *(external)*, Gujarat Police *(external)*.
- **India Government (6):** UPSC, SSC, RRB, IBPS, SBI Careers, India Post *(official external search links; no unauthorized scraping)*.
- **Private Sector (8):** Naukri.com *(partner adapter + link)*, Indeed India, LinkedIn Jobs, Foundit, Apna, Shine, WorkIndia, National Career Service *(adapter + link)*.
- **International (2 directory + additional live APIs):** Remote OK *(live)*, We Work Remotely *(live)*, plus Jobicy, Arbeitnow, Himalayas, Remotive, The Muse, RemoteJobs.org, SmartRecruiters, Greenhouse, Lever, Ashby.
- **Freelance & Internships (3):** Upwork *(gated adapter + link)*, Freelancer *(gated adapter + link)*, Internshala *(external link)*.

---

## 3. Genuine Local Supabase Job Counts & Performance

- **Total rows in `public.jobs` (local Supabase `127.0.0.1:54321`):** **`21,412`** genuine indexed vacancies (**`19,731`** unique `title|company` pairs; **`1,681`** potential cross-provider duplicates).
- **Exact provider-wise breakdown (13 active sources):**
  | Source | Jobs |
  |---|---:|
  | `himalayas` | 8,348 |
  | `greenhouse` | 3,718 |
  | `jobtech` (Arbetsförmedlingen) | 3,685 |
  | `jobicy` | 1,728 |
  | `ashby` | 1,572 |
  | `weworkremotely` | 602 |
  | `arbeitnow` | 599 |
  | `remotejobs` | 456 |
  | `lever` | 410 |
  | `remoteok` | 183 |
  | `smartrecruiters` | 94 |
  | `remotive` | 14 |
  | `careersphere` | 3 |
- **`GET /api/job-board?limit=20` Latency Benchmark:**
  - Cold: **`1,150ms`**
  - Warm 1: **`230ms`** (**< 500ms target**)
  - Warm 2: **`193ms`** (**< 500ms target**)
- **Sync / Cron endpoints:**
  - `GET/POST /api/admin/job-sync` — centralized Admin synchronization settings (enable/disable, intervals, pause/resume, manual fetch).
  - `GET/POST /api/cron/sync-jobs` — Vercel Cron / GitHub Actions queued background sync (`vercel.json` + `.github/workflows/job-sync.yml`).
  - `GET /api/cron/job-alerts` — scheduled job alerts.
  - `GET /api/job-board` — indexed Supabase-backed search/filter/pagination (never scrapes all external providers on page open).

---

## 4. Dashboard Header & Profile Photo Management Improvements

**Files updated:**
- `src/app/focus/DashboardPhoto.js` — replaced standalone `Upload` / `Download` / `Remove profile photo` buttons with a single accessible **`Change Photo`** dropdown trigger (`aria-haspopup="menu"`, `aria-expanded`, `Escape` + outside-click close). Menu items:
  - **Upload Profile Photo** / **Replace Profile Photo**
  - **Download Photo** (when a photo is loaded)
  - **Remove Profile Photo** (shown *only* inside the dropdown and *only* when an uploaded profile photo exists)
- `src/app/focus/DashboardPhoto.module.css` — clean semantic theme styling (`40px` height, `12px` radius, `13px` font-weight `600`, light/dark mode compatible, responsive mobile popover).
- `src/app/focus/Workspace.js` — right-aligned single-row header container displaying **only** these three buttons in order:
  **`Edit Profile` (`/candidate/profile`) | `Change Photo` (dropdown) | `Guided Tour`**.

---

## 5. Verification Results

- **ESLint (`DashboardPhoto.js`, `Workspace.js`):** **0 errors, 0 warnings**
- **Unit tests (`npm test`):** **`136/136 PASS` (`1.72s`)** — including batch upsert (`500`), cross-provider deduplication, keyset cursor search, match scoring, unsubscribe tokens, and application snapshots.
- **No unauthorized scraping or fabricated jobs.**
- **Local Supabase (`127.0.0.1:54321`) verified:** `21,412` indexed jobs present.
- **Headed Google Chrome (`http://localhost:3001`):**
  - `Edit Profile` visible & navigated cleanly to `/candidate/profile` (**PASS**).
  - `Change Photo` opened accessible popover menu (`role="menu"`), displayed `Upload Profile Photo`, closed on `Escape`, and `standaloneRemove: 0` (**PASS**).
  - `GET /api/job-board` → **`200 OK`**, `1545ms`, `20` indexed jobs returned (**PASS**).

---

## 6. Remaining Provider Authorization Requirements & Limitations

- Partner/API credentials are required for `adzuna`, `jooble`, `freelancer`, `upwork`, `naukri`, `ncs`, and `anubandham` to fetch live feeds.
- Government portals without public JSON/RSS APIs (OJAS, GPSC, GSSSB, GPSSB, Gujarat High Court, Gujarat Police, UPSC, SSC, RRB, IBPS, SBI, India Post) remain official external search links to respect terms of service and access controls.
