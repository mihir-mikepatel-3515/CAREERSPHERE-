# Master Architecture V5.0 — 16-Branch Tracker

Status values: `NOT STARTED` | `IN PROGRESS` | `BLOCKED` | `IMPLEMENTED` | `VERIFIED`

| Tier | Branch | Existing Implementation | Current Status | Remaining Requirements / Blockers |
|---|---|---|---|---|
| 1 | **01: Global Job Sources** | 36-provider registry in `src/lib/jobs/discovery-engine/worker.mjs` (`11` live public APIs + `25` transparently classified). | **IMPLEMENTED** | External credentials needed for Naukri, Indeed, Anubandham, NCS, USAJOBS, Freelancer; no public API for OJAS/GPSC/GSSSB. |
| 1 | **02: Live Discovery Engine** | Continuous daemon `scripts/run-live-discovery-worker.mjs` running (`15m` cycle, PID lock, stale recovery, atomic checkpoint). | **VERIFIED** | 30-min sustained observation continues in background; add per-provider adaptive scheduler. |
| 1 | **03: Geographic Priority Engine** | `src/lib/jobs/discovery-engine/geo-priority.mjs` (unit tested with Navsari/Gujarat & Stockholm/Sweden). | **VERIFIED** | Connect dynamic tiers directly into worker request ordering. |
| 2 | **04: Temporary Raw Job Storage** | Durable atomic file-backed TTL store (`src/lib/jobs/discovery-engine/storage.mjs`, temp-file + `renameSync()`). | **VERIFIED** | Optional future hosted adapter (Upstash Redis / Cloudflare R2) requires approval. |
| 2 | **05: Job Data Processing Engine** | `extract.mjs` integrated live into `worker.mjs` + enriched store (`skills`: `271`→`801`, `exp`: `114`→`228`, `both`: `215`). | **VERIFIED** | `62` Swedish JobTech rows await Admin `requiresReview` approval. |
| 2 | **06: Temporary Global Search Index** | `src/lib/jobs/discovery-engine/search-index.mjs` + `v4-reader.mjs`. | **VERIFIED** | Wire optional dedicated search engine (Typesense/Meilisearch) only if scale warrants. |
| 3 | **07: Candidate Intelligence** | `job_candidate_profile` RPC + complete approved Master Profile loader. | **VERIFIED** | Preserve strict candidate account isolation across all views. |
| 3 | **08: Intelligent Job Retrieval** | `20261231134700_job_search_context.sql` single-snapshot RPC, warm P95 `43–328 ms`. | **VERIFIED** | Keep rolling-date bypass monitored. |
| 3 | **09: Mandatory Eligibility Engine** | `assessVacancy` checks in `src/lib/jobs/intelligence.mjs`. | **VERIFIED** | Maintain strict separation of training vs. professional employment. |
| 3 | **10: Compatibility Scoring Engine** | Scoring Engine `v2.0.1` (`40/25/10/10/10/5`), rescaling, `Not Enough Data` safeguard. | **VERIFIED** | Tested across boundaries `100, 80, 79, 60, 59, 40, 39, 20, 19`. |
| 3 | **11: Compatibility Ranking** | `rankVacancies` descending score + freshness/verification/distance tie-breakers. | **VERIFIED** | Covered by `tests/scoring-v2.test.mjs` and `tests/job-advanced-search.test.mjs`. |
| 4 | **12: Filters & Sorting Engine** | `src/lib/jobs/search-core.mjs`, `AggregatedJobBoard.js`. | **VERIFIED** | Interactive built-in browser pass pending `execute_url` approval. |
| 4 | **13: Live Job Delivery API** | `/api/job-board`, `/api/job-board/v4`, `/api/job-board/live` (SSE). | **VERIFIED** | Guest `401`, auth `200` on `/api/job-board/v4` (`engine: "v4-temporary-index"`, `scoringVersion: "2.0.1"`, **`30` fresh India jobs**, live heartbeat `1,533` temp records). |
| 4 | **14: CareerSphere Job Finder** | `/candidate/jobs` mounts `V4LiveFeedBanner` (`GET /api/job-board/v4` + `EventSource("/api/job-board/live")`). **Verified in Chrome: `12` live cards, `0px` overflow (`1440`/`390`), `0` console errors.** | **VERIFIED** | Built-in browser interactive pass pending `execute_url` approval. |
| 5 | **15: Selective Supabase Storage** | `planSelectivePersistence` in `pipeline.mjs`; zero bulk writes from live worker. | **IMPLEMENTED** | Measure live read/write reduction across full candidate UI sessions. |
| 5 | **16: Admin Engine Control Center** | `/admin/jobs/engine` + `GET/POST /api/admin/job-engine` (Pause/Resume/Cleanup Expired/Refresh + 36-provider health table). | **VERIFIED** | Interactive built-in browser pass pending `execute_url` approval. |
