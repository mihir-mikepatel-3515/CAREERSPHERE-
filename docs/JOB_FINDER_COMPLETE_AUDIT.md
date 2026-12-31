# CareerSphere Find Job audit

**Baseline** · `codex/testing` at `1b6495e` in `careersphere-codex`

**Target** · `http://localhost:3001`, isolated local Supabase on Colima profile `careersphere`

**Mode** · Audit only

## Readiness

**Not ready to sign off.** Public job details and anonymous route protection worked in the local environment. The Admin sync schedule cannot be saved against the current local schema, and the scheduled worker does not use the Admin schedule configuration. Chrome confirmed layout, keyboard focus, filter restoration and missing-job HTTP status defects. Candidate and Admin write workflows, two-account isolation, and live providers remain unverified. No P0 finding was confirmed in the evidence collected.

The tested stack is Next.js 16.5.0, React 19.3.1, TypeScript with mixed JS/TS source, Supabase Auth/Postgres/Storage, and Playwright on installed Google Chrome. This board uses CSS modules and global theme tokens. Tailwind was absent from the package manifest. Read the project rules, handover, and the job discovery, sync and alerts notes before tracing the code. The testing server was already running from the expected worktree. Port 3000 was untouched.

## Evidence and feature matrix

Browser results below distinguish the live Next.js route and real local Supabase reads from intercepted responses. The replay used a captured local catalog sample on the actual rendered UI. Search and suggestions use a rate-limit counter that can write to Supabase. Those endpoint calls were intercepted during UI testing. Candidate pages can also import legacy browser data on mount. Existing anonymous route checks and SQL reads were used for boundaries, without creating a session or altering records.

| Workflow | Status | Evidence and boundary |
| --- | --- | --- |
| Public listing shell | PASS | Actual Chrome navigation to `/jobs` returned 200. Twenty cards rendered from replayed local catalog rows. |
| Public detail and official URL | PASS | Actual local database-backed detail returned 200 for a SmartRecruiters listing. The rendered external link matched the stored URL and used `noreferrer`. Employer destination was left unopened. |
| Unknown or expired details | FAIL | Unknown UUID renders the not-found page with HTTP 200 in local Chrome. Normal database discovery suppresses deadlines already past. Direct catalog reads differ, as described below. |
| Text and location | PARTIAL | Chrome sent `q=Engineer` and `location=Ahmedabad`. Local RPC returned 21 Ahmedabad matches in the tested Gujarat query. Skills recommendation projection returned rows. Company-specific result quality and suggestion endpoint behavior remain unverified. |
| Gujarat, international and remote | PARTIAL | Chrome selected Worldwide and Remote and reset to Gujarat. Local RPC returned records in Gujarat and Worldwide and every row in the tested Remote sample had `remote=true`. Actual device-location permission and live geocoding were outside the read-only exercise. |
| Industry, employment, experience, salary | PARTIAL | Chrome transmitted Engineering, full-time, senior, INR minimum and salary sort. Local RPC returned rows for individual industry, employment and experience queries. All sampled employment rows matched. All 183 local salary-bearing active rows were USD and the tested INR minimum returned zero. Actual combined result relevance and INR display with a real INR row are unverified. |
| Pagination, ordering and duplicate prevention | PARTIAL | Replay increased from 20 to 40 after Load More. Two adjacent local newest pages shared zero IDs. Local inventory had 317 duplicate key groups with 343 excess eligible rows. The RPC deduplicates before paging. Cross-window display dedupe and ranking remain bounded by the implementation described below. |
| Reset and restoration | FAIL | Reset worked. Search and city disappeared after reload. Browser history restoration was not verified independently. |
| Loading, empty and recoverable error | PARTIAL | Real shell loaded. Replayed empty and controlled 503 messages rendered, and clearing filters recovered the list. Loading detail and retry behavior against a failing live backend were not measured. |
| Three-card desktop layout | FAIL | Four cards at 1440 px. Three at 1024 px. |
| Tablet, phone and themes | PASS | Public board replay showed two cards at 768 px and one at 390/320 px. No page-level horizontal overflow at any measured width. Card background changed from `rgb(255, 255, 255)` to `rgb(17, 24, 39)` using the stored theme preference. Private layouts, theme-toggle click and a full accessibility pass remain unverified. |
| Keyboard use | FAIL | Enter opened the detail dialog and Escape closed it. Focus failed to return to the opener. |
| Active listing quality | PARTIAL | Catalog and historical imports exist. Current links, actual provider freshness and listing accuracy were not checked against external sites. `discover_jobs` omitted expired rows in the tested sample. An anonymous database role could read 122 past-deadline rows still marked active. |
| Provider fallback, limits and on-demand live search | NOT TESTED | Source and historical logs reviewed. No live provider, geocoder or sync calls. |
| Automatic refresh and Admin schedule | FAIL | The Admin schedule field is absent in local schema and the scheduler does not consume the stored schedule. UI catalog polling and provider ingestion run on separate paths. |
| Admin catalog, edit, categories and reports | PARTIAL | Anonymous access boundaries verified where exercised. Authenticated screen state, CRUD, moderation, category changes and provider configuration persistence unverified. |
| Match score and skills explanation | PARTIAL | Source uses dedicated deterministic scoring and separates missing skills from matched evidence. Relevant tests passed. Authenticated profile provenance, browser display and consistency between client and server remain unverified. |
| Make CV for This Job | PARTIAL | Route handoff and new-document persistence path traced. Unit evidence covers factual constraints. No live AI call, document creation, provider fallback or final editor handoff. |
| Job-specific cover letters | PARTIAL | Source has a job-aware editor and application attachment flow. Selected job, generated wording and persisted document remain unverified live. |
| Saved Jobs | PARTIAL | Anonymous page and API denied access, and schema has an owner policy and unique user/job pair. Authenticated save, remove, persistence, activity totals and stale-record UI remain unverified. |
| Apply and application preparation | PARTIAL | Opening the employer site is a separate application preparation stage in source. Actual browser confirmation, tracking, package generation, status updates and persistence remain unverified. |
| Applications, activity and private files | PARTIAL | Anonymous protected routes denied access. Ownership, cache behavior and private download paths inspected. No two-account session, refresh/count comparison, upload, download or deletion occurred. |
| Saved searches and alerts | PARTIAL | Implementation and schedule inspected. Subscription, notification delivery and unsubscribe mutation remain unverified. |
| Global salary/ranking across search pages | FAIL | Salary direction and profile matching are applied inside relevance-based batches in source. Page-wide/global order is unsupported by that design. |
| Job board CSS, JS and TypeScript checks | PASS | Targeted ESLint and project `tsc --noEmit --incremental false` both exited 0. |
| Production build | NOT TESTED | Isolated attempt stopped when `next/font` could not resolve `fonts.googleapis.com` for Plus Jakarta Sans. No application build verdict. |

### Browser, database and performance observations

- Chrome visited the public listing and public detail. At widths 1440, 1024, 768, 390 and 320 px, observed columns were 4, 3, 2, 1 and 1. Horizontal overflow measured 0 px at each width. Filter parameter assertions used replay responses. The browser caught no uncaught page errors. The three observed failing search requests in the final run were the intentional 503 injections.
- Live anonymous GETs returned 307 to `/login` on candidate Jobs, Preferences, Saved Jobs, Applications, job details and application preparation. Admin Jobs, New Job, Sync, Reports, Categories and Settings returned 307 to `/admin/login`. Saved Jobs, Applications, activity, Admin Jobs, Admin Sync, Admin Reports and Admin Categories APIs returned 401.
- SQL ran in a read-only transaction. It observed 20,987 status-active catalog rows, 122 past deadlines, 183 salary-bearing rows and no `__schedule__` row. The `anon` role saw zero hidden or explicitly expired-status rows, could read the 122 status-active past-deadline rows, and received permission denied on `saved_jobs`. This is a guest boundary result. Authenticated cross-account reads, signed object retrieval and Admin access decisions need real authorized sessions.
- SQL execution took 93.3 ms for one 21-row Gujarat query and 257.6 ms for one 101-row worldwide engineer ranking pull. These are local `EXPLAIN ANALYZE` samples. Public dev shell to first replayed card took 1.13–2.44 s over two runs. No production latency, load, live throttle or provider benchmarks.
- The catalog has GIN text/skills and trigram city/location indexes, plus active region/city and status/posting indexes. Owner lists have user-oriented keys; the worker has a due-queue index. Public search cache is 30 seconds plus 60 seconds stale-while-revalidate per source. Authenticated, POST, nearby and skill-specific search uses private/no-store. Admin catalog and candidate activity also declare private/no-store. Remaining private API response headers were not measured in an authenticated context.
- Relevant Node tests passed 40/40. They cover discovery, geography, suggestions, matching, stale listings, sync URLs, application history, CV fact checks and Supabase helpers. The existing `e2e/job-discovery.spec.js` was reviewed and skipped because it uses the original write-capable search API. The audit ran an isolated Chrome harness instead. No application tests or fixtures were added.

## Confirmed findings

### JOB-AUDIT-001 · P1 · Admin schedule cannot control automatic synchronization

**Reproduction and actual:** Inspect `provider_settings` on the isolated local database. The `config` column count is zero and migration `20261230154000` is absent from local migration tracking. Read the Admin schedule PUT and scheduled dispatch. PUT attempts to write `config` and maps failures to 503. Even with the migration, the Admin route is the only runtime reader of `__schedule__`. The scheduled route enqueues and processes according to repository schedules without checking Admin Pause or interval. This conclusion comes from schema and source. No PUT, cron or sync request was issued.

**Expected:** Admin can change the interval or pause future automatic runs. The worker observes those settings with a defined policy for queued work and explicit manual runs. The UI reflects the next eligible execution.

**References:** [Admin schedule](../src/app/api/admin/job-sync/route.js#L106), [scheduled dispatch](../src/app/api/cron/sync-jobs/route.js#L13), [schema change](../supabase/migrations/20261230154000_job_sync_schedule.sql), [worker](../src/lib/jobs/sync.js), [GitHub schedule](../.github/workflows/job-sync.yml), [Vercel schedule](../vercel.json).

**Regression criteria:** On the authorized local instance, verify migration state, schedule GET/PUT/reload, paused runs, resumed due times, overlapping triggers and explicit Run Now semantics. Verify changes to the cadence take effect without redeploying.

### JOB-AUDIT-002 · P2 · Direct anonymous catalog reads include expired vacancies

**Reproduction and actual:** In a local read-only transaction, use the standard anonymous database role and count visible `jobs` with `expires_at <= now()`. The count was 122. Discovery RPC and public details apply their own expiration conditions.

**Expected:** If past-deadline jobs are excluded from the public catalog, apply that condition consistently at the public read boundary. Keep any required Admin history accessible through its authorized path.

**References:** [public RLS](../supabase/migrations/20261217090000_job_marketplace.sql#L101), [discovery filter](../supabase/migrations/20261228040000_job_discovery.sql#L24), [public detail filter](../src/lib/jobs/public.js#L40), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

**Regression criteria:** Public listing, public detail and anonymous catalog reads exclude expired and hidden fixtures. Existing saved/application history retains the necessary snapshot. Admin can read authorized historical listings.

### JOB-AUDIT-003 · P2 · Results do not have a global salary order

**Reproduction and actual:** Trace a `salary-desc` or `salary-asc` search broad enough for more than 100 matches. The endpoint sends `sort=relevance` to the RPC, sorts the first relevance window locally, pages within it and moves to another window. The UI offers salary direction without describing the window. This is a control-flow finding. The sparse local USD salary data did not verify an authenticated multi-page browser sequence.

**Expected:** Salary ordering is stable across pages, with explicit policy for missing salary and unlike currencies. If product intentionally offers a limited sort, its scope is visible to the user. Profile ranking may likewise be bounded only if the limits are communicated.

**References:** [ranking window](../src/app/api/job-board/route.js#L154), [sort control](../src/app/components/jobs/AggregatedJobBoard.js#L785).

**Regression criteria:** With a salary-bearing fixture outside the first 100 relevance results, assert that the highest/lowest eligible amount appears on the correct page. Test ties, missing values, mixed currencies and consistent pagination.

### JOB-AUDIT-004 · P2 · Job detail dismissal loses keyboard focus

**Reproduction and actual:** On `/jobs` using local inventory replay, focus the first card, press Enter, then Escape. Chrome closed the dialog but the original card was no longer the active element.

**Expected:** Focus returns to the card, or to a predictable list control if the card has disappeared.

**Reference:** [detail dialog dismissal](../src/app/components/jobs/AggregatedJobBoard.js#L1215).

**Regression criteria:** Check Escape and the close button at desktop and mobile widths, then Tab to the next control in the expected order.

### JOB-AUDIT-005 · P2 · Job search filters disappear on reload

**Reproduction and actual:** On `/jobs`, search Engineer in Ahmedabad. The correct parameters were sent, but the address remained `/jobs` with no query. After reload the search input was empty. The active board reads initial search parameters and does not publish the submitted filters back to the route.

**Expected:** An intentional submitted search can be restored after reload or via a shareable URL. Device coordinates must stay out of the URL.

**Reference:** [filter initialization](../src/app/components/jobs/AggregatedJobBoard.js#L196).

**Regression criteria:** Verify reload, job-detail return, browser Back/Forward, filtered links and Clear Filters. Cover scopes, sort and supported advanced filters.

### JOB-AUDIT-006 · P3 · Desktop grid renders four cards

**Reproduction and actual:** Open the public board with sufficient results at 1440 px. It rendered four cards across, outside the requested desktop three-card layout. At 1024 px it rendered three.

**Expected:** Three cards at the tested desktop widths, with existing tablet and mobile stacking.

**References:** [full-page grid](../src/app/components/jobs/AggregatedJobBoard.module.css#L705), [large container override](../src/app/components/jobs/AggregatedJobBoard.module.css#L769).

**Regression criteria:** Measure computed columns and horizontal overflow at 1440, 1024, 768, 390 and 320 px, preserving internal scroll and existing theme behavior.

### JOB-AUDIT-007 · P3 · Missing public listing sends a soft 404

**Reproduction and actual:** Navigate in Chrome to a syntactically valid UUID absent from local `jobs`. Main content displayed “404 · ROUTE NOT FOUND” while the HTTP response was 200. The detail page calls `notFound()` under Suspense. The result is consistent with Next.js response streaming.

**Expected:** Public clients that rely on status codes receive a genuine 404 for missing catalog listings, or an explicit alternative indexing policy if a streamed soft 404 is accepted.

**Reference:** [public detail and Suspense](../src/app/jobs/%5BjobId%5D/page.js#L18).

**Regression criteria:** Missing and expired entries do not resolve as indexable 200s. Existing public listings return 200 and retain valid metadata.

## Implementation inventory

### Routes and components

| Area | Entry files and responsibilities |
| --- | --- |
| Public discovery | `src/app/jobs/page.js` mounts the catalog board. `src/app/jobs/[jobId]/page.js` renders the listing, metadata and relevant jobs, with a live ID path. `src/lib/jobs/{public.js,seo.mjs}` reads and formats public detail. `src/app/{robots.js,sitemap.js}` are the public indexing boundaries. |
| Candidate discovery | `src/app/candidate/jobs/{page.js,[jobId]/page.js,preferences/page.js,preferences/Preferences.js}` covers board, detail and preferences. `src/app/candidate/jobs/[jobId]/apply/{page.js,Prepared.js,Prepared.module.css}` covers application preparation, user copy, attachments and the official site. |
| Board UI | `src/app/components/jobs/{AggregatedJobBoard.js,AggregatedJobBoard.module.css,JobAutocompleteInput.js,JobDetails.js,ProfileCompletionGate.js,SmartApplyModal.js,SmartApplyModal.module.css,JobTailoringPanel.js,JobReturn.js,ListingGrid.module.css}` covers filter controls, inventory request state, detail, matching, application and routing. |
| Candidate lists | `src/app/candidate/{saved-jobs/page.js,saved-searches/page.js,applications/page.js,applications/[applicationId]/page.js}` mounts `src/app/components/jobs/{SavedJobsPage.js,SavedSearchesPage.js}` and `src/app/components/applications/{ApplicationsPage.js,ApplicationDetailsPage.js,ApplicationStatus.js,ApplicationCard.js}` for filtering, records, status and history. |
| Admin | `src/app/admin/jobs/{page.js,new/page.js,[jobId]/edit/page.js,sync/page.js,reports/page.js}`, `src/app/admin/categories/page.js` and job-related links/options in `src/app/admin/settings/`. Catalog CRUD and reports have dedicated APIs. Settings, historical sync logs and queue controls are in the Sync surface. |
| Document handoff | `src/app/candidate/{cv/page.js,cv/CvClientPage.js,resume/page.js,resume/new/page.js,resume/ResumeClientPage.js,cover-letters/page.js,cover-letters/CoverLettersClientPage.js}` and `src/app/focus/{JobCv.js,Builder.js,DocumentJobs.js,DownloadPdf.js,document.mjs}` provide job context, generation, editing and attachment exports. `src/lib/jobResumeTailor.js` provides local tailoring utilities. Only job-specific paths were followed. |
| Discovery and ranking | `src/lib/jobs/{search-core.mjs,match-score.mjs,location-priority.mjs,gujarat.mjs,gujarat-locations.mjs,pending-search.mjs,suggestion-taxonomy.mjs,staleness.mjs,external-links.mjs,normalize.js,normalize.d.ts,types.ts}` normalizes search and feed data, scores profiles, controls geography and filters links. |
| Application and ownership | `src/lib/jobs/{application-core.mjs,application-history.mjs,application-eligibility.mjs,completion.mjs,pending-application.mjs,migrateLegacyCandidateData.js,admin.js,alert-token.mjs}` covers lifecycle, profile gating, local migration and alert tokens. `src/lib/admin/legacyJobsMigration.js` is the Admin legacy import bridge. `src/lib/server/{authStore,rateLimit}*` and `src/lib/supabase/` are shared auth, throttling and data boundaries. |
| AI implementation | `src/app/api/resume/tailor/route.js`, `src/lib/server/ai/{jobCv.mjs,providerRegistry.js,providerCatalog.mjs,providerUtils.js,providerConfig.js,localPolicy.js,requestValidator.js,providers/}`. Candidate account and profile eligibility are checked, the saved Master Profile is read from the candidate's own `user_data`, and the job and facts feed evidence-index and factual-validation steps. `JobCv.js` persists a separate document then routes with its ID and job ID. The editor also carries job context to Cover Letters. Matching uses deterministic comparisons of profile skills, experience, education and job preferences rather than a provider call. No provider output was inspected live. |
| Legacy and alternate surfaces | `src/services/jobService.js`, `src/data/jobsData.js`, `src/app/components/home/{FeaturedJobs.js,JobSearch.js,CategoriesSection.js}` and `src/app/components/jobs/{JobFinder.js,JobFinder.module.css,JobSearchBar.js,JobFilters.js,JobCard.js,ImportJobBox.js}`. The two main routes use AggregatedJobBoard. Legacy data/service components have separate consumers or no direct mount in the audited routes; sample data is not evidence of live hiring. |
| Verification and operations | `e2e/job-discovery.spec.js`; `tests/job-{discovery,geography,suggestions,match-engine,cv,sync-urls}.test.mjs`, `tests/{jobs-staleness,application-history,supabase-core}.test.mjs`; `scripts/{check-job-grid,check-job-sources,sync-jobs,seed-sample-jobs,sample-jobs-data}.mjs`; `docs/{job-finder-refresh,job-sync,job-alerts,job-import-2026-12-22}.md`. |

### APIs

Paths below map to `src/app/api/<path>/route.js`.

| Path | Methods and use |
| --- | --- |
| `/api/job-board` | GET/POST · discovery RPC, filters, profile ranking, cursor, inventory and cache policy. Both verbs can update the throttle. |
| `/api/jobs`, `/api/jobs/[jobId]` | GET · on-demand external aggregators and normalized single detail, including live provider IDs. |
| `/api/jobs/suggest`, `/api/jobs/location` | GET suggestions · job/skills/location taxonomy and upstream enrichment. GET/POST location · reverse geocoding and a known-location fallback. |
| `/api/jobs/[jobId]/report`, `/api/jobs/activity` | POST report · flags a listing. GET activity · private candidate job counts. |
| `/api/jobs/saved`, `/api/jobs/saved/import-local` | GET/POST/DELETE saved list · list, save and unsave. POST import · authenticated legacy browser migration. |
| `/api/jobs/applications`, `/api/jobs/applications/[applicationId]` | GET/POST list/start · includes eligibility and job snapshot. GET/PATCH/DELETE detail · candidate-specific status, tracking and deletion. |
| `/api/jobs/applications/{upload,import-local}`, `/api/jobs/applications/[applicationId]/resume` | POST upload/import · private files and legacy data. GET resume · authorized attachment retrieval. |
| `/api/documents/application`, `/api/resume/tailor`, `/api/ai/providers` | Application export and tailoring POST routes, plus shared model/provider GET and preference PUT. The selected job context is the integration boundary. |
| `/api/job-alerts`, `/api/job-alerts/[searchId]`, `/api/job-alerts/unsubscribe` | GET/POST subscriptions, PATCH/DELETE individual search, GET confirmation and POST unsubscribe. |
| `/api/admin/jobs`, `/api/admin/jobs/import-local` | GET/POST/PATCH/DELETE catalog. POST legacy catalog import. |
| `/api/admin/job-sync` | GET inventory and schedule, PUT schedule, PATCH provider settings, POST Admin-triggered sync operations. |
| `/api/admin/categories`, `/api/admin/job-reports` | GET/POST/DELETE for categories, GET/PATCH for moderation reports. |
| `/api/cron/sync-jobs`, `/api/cron/job-alerts` | GET/POST synchronization dispatch and GET alerts dispatch, protected by a scheduler credential. |

### Database, migrations and scheduling

| Data | Relationship and protection |
| --- | --- |
| `jobs` | Catalog and external ID metadata. Unique source/external ID, nonunique normalized dedupe key with selection-time deduplication. Public select permits active status. Worker retires expired listings. |
| `saved_jobs`, `applications` | Candidate-to-job records. Owner policies and unique candidate/job keys. External application snapshots also have a candidate/external-job uniqueness constraint where populated. Applications allow authorized Admin reads. |
| `application_events`, `application_packages` | Child history linked to applications, with owner read policies. Job target snapshots support history after the original listing changes. Private candidate application Storage uses the migration-backed owner boundary. |
| `user_data` | Owner-scoped Master Profile and connected candidate documents/preferences. Only job uses were reviewed. The job board and tailoring endpoint query the signed-in user's profile key. |
| `saved_searches`, `job_alert_queue` | Owner-managed search and privileged alert dispatch queue. |
| `job_categories`, `job_reports` | Admin category and moderation data. Reports are candidate-owned on create/read with separate Admin moderation policies. |
| `sync_queue`, `sync_logs`, `provider_settings` | Worker units, historical results, provider controls and intended schedule config. Admin policies and server-side operational writes. |
| `api_rate_limits` | Server-side request accounting. Public search limit in source is 60/60s. Privileged tracking and job-specific live rate discipline were inspected, not exercised. |
| SQL functions and operations | `discover_jobs` uses JSON filters and offset to return a page or larger ranking window, with an invoker-accessible catalog. The older search RPC remains in migration history. Queue claiming and rate-limit accounting have their own migration functions. |

Direct migration files under `supabase/migrations/`:

- `20261217090000_job_marketplace.sql` defines catalog, saved jobs, applications, queue, logs, settings and reports. `20261217100000_sync_queue_claim.sql` adds queue claiming. `20261217110000_job_search_rpc.sql` adds earlier catalog search.
- `20261217120000_admin_job_categories.sql` covers categories. `20261217130000_candidate_applications_storage.sql` covers application fields and private uploads. `20261217140000_api_rate_limits.sql` covers throttling. `20261217150000_job_alerts.sql` adds saved searches and alert queue.
- `20261218102334_job_application_start_tracking.sql`, `20261218151012_applications_delete_own_rows.sql`, `20261218151650_applications_rls_policy_optimization.sql`, `20261218151802_applications_read_policy_initplan.sql` and `20261219050000_operations.sql` evolve status, access, indexes and operational queries.
- `20261220170000_application_packages.sql` adds package/event history and preparation stages. `20261228040000_job_discovery.sql` adds discovery RPC and index support. `20261228041000_job_context.sql` and `20261229050000_discovery_page_labels.sql` augment listing detail and geography. `20261230154000_job_sync_schedule.sql` adds schedule configuration and is pending locally.
- `supabase/config.jsonc` configures the isolated services. `supabase/schema.sql` is a schema reference. Actual local policies and migration tracking were read from Postgres.

The Vercel repository schedule calls enqueue and process at 02:17 UTC daily and alerts at 03:00 UTC. The GitHub workflow runs on a 15-minute trigger and separates enqueue from processing. No hosted schedule was queried. The browser refreshes the first page of persisted catalog reads on a five-minute timer while visible and idle. Window focus separately refreshes profile state. Neither browser behavior runs provider ingestion. Worker implementation is in `src/lib/jobs/{sync.js,sync-core.mjs}`; adapters are in `src/lib/jobs/providers/`.

### Providers and local evidence

All current live-provider statuses are **NOT TESTED**. Counts below are local status-active rows and may include passed deadlines. A historical success confirms a recorded run only. Separate on-demand sources are JobsForce India, Workers Town, Youth4work and Jobicy via `src/app/api/jobs/route.js`. Those sources were inspected without external calls. Portal links such as Naukri, Upwork or Freelancer do not establish an API integration.

| Adapter | Local status-active rows | Latest recorded local run |
| --- | ---: | --- |
| SmartRecruiters | 94 | Success, 0 fetched |
| RemoteJobs.org | 407 | Success, 45 fetched |
| Jobicy | 1,728 | Success, 40 fetched |
| Arbetsförmedlingen / JobTech | 3,670 | Success, 85 fetched |
| Greenhouse | 3,606 | Success, 27 fetched |
| Lever | 399 | Success, 0 fetched |
| Ashby | 1,518 | Success, 64 fetched |
| Himalayas | 8,325 | Failed |
| RemoteOK | 183 | Success, 99 fetched |
| Remotive | 14 | Success, 13 fetched |
| Arbeitnow | 599 | Success, 299 fetched |
| The Muse | 0 | Failed |
| We Work Remotely | 444 | Success, 428 fetched |
| Government feed | 0 | Success, 0 fetched |
| Adzuna, Jooble, Freelancer, Upwork, Naukri, NCS, Anubandham, configured RSS | 0 | No run observed for these adapters in the local logs |

Adapter modules are `src/lib/jobs/providers/{smartrecruiters.mjs,remotejobs.ts,jobicy.ts,jobtech.ts,employer.ts,adzuna.ts,jooble.ts,himalayas.ts,remoteok.ts,remotive.ts,arbeitnow.ts,themuse.ts,weworkremotely.ts,freelancer.ts,upwork.ts,naukri.ts,ncs.ts,anubandham.ts,government.ts,rss.ts}`. `gujarat-government.mjs` supports the government pathway. `provider-utils.ts` supplies pagination caps, pacing and Retry-After handling; the registry specifies a 40-second delay for RemoteJobs.org. The queue preserves existing inventory independently of current source failures. A zero-row success and a configured adapter must be distinguished from a source returning usable jobs.

Configuration names only:

- Supabase and origins · `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `CAREERSPHERE_BASE_URL`.
- Scheduling and ingestion · `CRON_SECRET`, `JOB_PROVIDER_DELAY_MS`, `JOB_PROVIDER_MAX_PAGES`, `JOB_RSS_FEED_URLS`, `WWR_RSS_FEED_URLS`, `GREENHOUSE_BOARDS`, `LEVER_BOARDS`, `ASHBY_BOARDS`, `SEED_SAMPLE_JOBS`.
- Partner feeds · `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ADZUNA_COUNTRIES`, `ADZUNA_CATEGORIES`, `JOOBLE_API_KEY`, `JOOBLE_SEARCH_QUERY`, `JOOBLE_LOCATIONS`, `FREELANCER_API_TOKEN`, `FREELANCER_API_ENDPOINT`, `UPWORK_API_TOKEN`, `UPWORK_API_ENDPOINT`, `NAUKRI_PARTNER_API_KEY`, `NAUKRI_PARTNER_FEED_URL`, `NCS_API_KEY`, `NCS_FEED_URL`, `ANUBANDHAM_API_KEY`, `ANUBANDHAM_FEED_URL`, `GOV_JOBS_FEED_URL`, `GOV_JOBS_API_KEY`.
- Alerts · `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `JOB_ALERT_UNSUBSCRIBE_SECRET`.
- AI/provider selection and limits · `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `APYHUB_API_KEY`, `AI_DEFAULT_PROVIDER`, `AI_DEFAULT_MODEL`, `AI_ENABLE_FALLBACK`, `AI_REQUESTS_PER_MINUTE`, `ALLOW_AI_POLICY_FILE`, `CAREERSPHERE_VERIFIED_FREE_ACCOUNTS`. These are app-level settings; provider choices, availability and actual fallback of job CV generation remain unverified. Rate limiting can share the configured `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` infrastructure where used.

## Ordered follow-up after approval

1. **P1** · Resolve the missing local schedule migration and make enqueue and worker dispatch honor the same schedule/pause state. Use isolated integration fixtures to verify overlapping triggers, due times and manual run semantics.
2. **P2** · Align public catalog expiration policy and add anonymous regression coverage alongside Admin historical-access and candidate snapshot coverage.
3. **P2** · Provide consistent salary ordering across pages or a clearly scoped ordering contract. Define currency behavior and test with a dataset larger than one ranking window. Restore submitted filter state without exposing private location. Restore focus on detail dismissal.
4. **P3** · Restore the three-card desktop rule and verify public detail HTTP status under production rendering. Re-run build in an environment with the existing required font asset available.
5. **Verification prerequisites** · Obtain authorized candidate and Admin sessions on isolated local Supabase. Authorize synthetic writes before testing Save/Unsave, applications, status changes, legacy imports, Admin settings and moderation, alert subscription, upload/download or generated document persistence. Verify ownership with two dedicated users and Admin permissions with a real authenticated session. Record pre/post counts and clean up approved fixtures. Exercise browser data and UI for all affected private routes, loading states, sorting, tabs and responsive widths after authorization.
6. **External prerequisites** · Obtain approved test access to verify provider connectivity, official link liveness, request limits, actual generation/fallback and job alert delivery. Until then use source, deterministic unit evidence and the historical local logs for their limited scope.

The audit stops here. Application code, dependencies, migrations, environment configuration, database records and the manual server were preserved. No employer application, sync, email, notification or AI generation was triggered.

## Resolution update

The original evidence above describes audit baseline `b36f60d`. The follow-up started with JOB-AUDIT-001 and used the same isolated local Supabase stack.

| Finding | Change | Regression evidence |
| --- | --- | --- |
| JOB-AUDIT-001 | Local schedule schema applied. The automatic tick now gates scheduling and claims on persisted settings. Dispatch and queue claims are atomic, with provider intervals and an explicit manual path. | Local Postgres passed rollback-scoped checks for pause, resume, due time, duplicate enqueue, duplicate claims, disabled provider handling and provider cooldown. |
| JOB-AUDIT-002 | Public catalog RLS now rejects past-deadline and sample listings. | Anonymous local SQL saw zero expired and zero sample listings. Normal application history retains its separate owner and snapshot boundary. |
| JOB-AUDIT-003 | Salary order now runs before pagination, with stable sorting within currencies and no inferred exchange rate. | Read-only local SQL checked two pages, 40 distinct IDs and zero ordering inversions. |
| JOB-AUDIT-004 | The board restores focus to the control that opened details when the dialog is dismissed. | Live Chrome verified Enter opens the dialog and Escape restores focus to the original card. |
| JOB-AUDIT-005 | Submitted filter state is reflected in the board route URL, with nearby coordinates excluded. | Live Chrome verified the submitted keyword survived reload and manual refresh returned catalog data. |
| JOB-AUDIT-006 | The desktop grid now caps the number of columns at three. | Live Chrome showed three columns at both 1440 and 1024 px, and no horizontal overflow down to 320 px. |
| JOB-AUDIT-007 | A job-specific public availability check responds before detail streaming. | Chrome received 404 and noindex for an absent valid UUID and for a malformed ID. A real local job returned 200. |

See [the live integration report](LIVE_JOB_INTEGRATION_REPORT.md) for provider connectivity, browser evidence, test status and deployment requirements. This follow-up did not deploy or modify hosted data.
