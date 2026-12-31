# CareerSphere live job integration

**Scope** · Find Job, its job-related Admin controls and directly connected workflows on `codex/testing`. The recovery tag `find-job-before-live` points to audit commit `b36f60d`.

## Sync and candidate feed

The protected scheduler now calls a single PostgreSQL dispatch function. It checks the global pause and cadence, checks configured and enabled providers against their intervals, and queues work atomically. The worker claims at most one active unit per provider at a time. A paused automatic run holds queued work. Admin manual processing remains available during a pause and a new manual batch still respects each provider's interval. A provider can complete a multipage batch without waiting its full interval between pages. The worker keeps existing access and job expiry logic.

The existing Job Finder reads Supabase catalog results. The visible first page rechecks every 60 seconds while idle. Opening details or application preparation, or loading more results, holds polling so the active view and pagination stay stable. **Refresh Jobs** reloads the current search on demand. The displayed catalog check time measures the browser's read. Provider sync time and status appear in Admin. Upstream polling uses provider-specific limits. Jobicy requests at most one automated pass per hour. Remotive also permits a slower polling cadence. [Jobicy](https://jobicy.com/jobs-rss-feed), [Remotive](https://remotive.com/remote-jobs/api).

Admin can save, pause and resume the automatic schedule, toggle adapters, set provider polling intervals, and explicitly sync an enabled provider. The Admin source directory includes the same 26 official links as the candidate board. Operational credentials stay in the deployment environment and server requests. No credentials are sent as page data.

## Provider status and authorization

A successful HTTP response with rows containing a title and listing URL is a connection probe. Local imports require the adapter to normalize and persist those rows. The count in the table is the number of response rows that met the probe, and may be larger than a normal import page.

| Source | Public endpoint probe | Import or configuration boundary |
| --- | --- | --- |
| Remote OK | HTTP 200, 100 rows | Existing public JSON adapter. Link attribution remains visible. [Remote OK](https://remoteok.com/faq) |
| We Work Remotely | HTTP 200, 100 rows | Protected local sync processed two units. One fetched 93 records, inserted 46 and refreshed 46 after deduplication. Neither unit reported a failure. [We Work Remotely](https://weworkremotely.com/remote-job-rss-feed) |
| Jobicy | HTTP 200, 5 rows | Existing public adapter, approved Jobicy links. Original ATS URLs require paid commercial access. [Jobicy](https://jobicy.com/jobs-rss-feed) |
| Arbeitnow | HTTP 200, 300 rows | Existing public JSON adapter. [Arbeitnow](https://www.arbeitnow.com/api/job-board-api) |
| Himalayas | HTTP 200, 5 rows | Existing public JSON adapter. Its jobs omit JobPosting markup. [Himalayas](https://himalayas.app/api) |
| Remotive | HTTP 200, 10 rows | Existing public JSON adapter with publication delay and attribution requirements. Its jobs omit JobPosting markup. [Remotive](https://remotive.com/remote-jobs/api) |
| Greenhouse | HTTP 200, 717 rows on sampled board | Public employer board, configure identifiers via `GREENHOUSE_BOARDS`. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html) |
| Lever | HTTP 200, zero usable rows from two sampled boards | Public employer board adapter, configure identifiers via `LEVER_BOARDS`. The sampled responses are insufficient to confirm usable integration. [Lever Postings API](https://github.com/lever/postings-api) |
| Ashby | HTTP 200, 174 rows on sampled board | Public employer board, configure identifiers via `ASHBY_BOARDS`. [Ashby Job Postings API](https://developers.ashbyhq.com/docs/public-job-posting-api) |
| Jooble | NOT TESTED | Requires `JOOBLE_API_KEY`. [Jooble API](https://jooble.org/api/about) |
| OJAS | NOT TESTED | APISetu collection reviewed. Authorized access and a validated job-record endpoint were unavailable. Official notice board link provided. [APISetu OJAS](https://directory.apisetu.gov.in/api-collection/ojas) |
| Upwork and Freelancer | NOT TESTED | Existing adapters need approved endpoint and server token for each provider. Official site links provided. [Upwork](https://developers.upwork.com/), [Freelancer](https://developers.freelancer.com/) |
| Anubandham, Naukri and NCS | NOT TESTED | Existing partner adapters require their approved feed URL and API key. Official site links provided. |
| GPSC, GSSSB, GPSSB, Gujarat High Court, Gujarat Police, UPSC, SSC, RRB, IBPS, SBI Careers and India Post | External link only | Official recruitments links available. No validated authorization and adapter for automatic ingestion through this workflow. |
| Indeed India, LinkedIn Jobs, Foundit, Apna, Shine, WorkIndia and Internshala | External link only | Official search links available. No authorized API integration verified. |

The additional existing feeds remain in the adapter registry. Logs may show historical imported rows for a provider even if it has since stopped returning usable records. No scraping system, paid provider call or third-party dependency was added. JobSpy and Crawlee were reviewed for reference. Their code was not reused. Cheerio and fast-xml-parser are potential feed parser dependencies and were unnecessary for the existing adapters. Lever's reference was used to check the board API. [JobSpy license](https://github.com/speedyapply/JobSpy/blob/main/LICENSE), [Crawlee](https://github.com/apify/crawlee), [Cheerio](https://github.com/cheeriojs/cheerio), [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser), [Lever Postings API](https://github.com/lever/postings-api).

## Changes and deployment

- Apply the existing `20261230154000_job_sync_schedule.sql` before `20261231053857_job_sync_dispatch.sql`. The new migration adds service-only scheduler functions and a queue index, excludes expired and sample jobs at the public RLS boundary, and ranks salary across the result set before paging. Salary direction sorts amounts within each currency and places unknown amounts last. No currency conversion is performed.
- The daily Vercel cron now invokes an automatic tick. The existing GitHub workflow calls the same tick on a five-minute trigger with the configured origin and scheduler secret. Actual intervals are bounded by scheduler delivery and provider-specific limits. A Vercel Hobby schedule alone runs at daily granularity. A one-minute hosted tick requires an authorized scheduler or plan that supports it. The deployment and hosted schedules were left untouched. [Vercel cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- For local operation, `npm run sync:jobs -- --scheduled` runs one tick and `npm run sync:jobs -- --watch` starts one-minute local ticks against port 3001. Both require the same local `CRON_SECRET` as the server. The existing `npm run sync:jobs -- <provider-id>` is a targeted manual run. Do not place the scheduler credential in public environment variables.
- The candidate board has a three-card desktop grid, a profile-driven Find My Job shortcut, latest jobs, source links, and separate external Apply Now and Track Application actions. Job-specific CV and cover-letter actions route to their existing document workflows. The match score is deterministic from saved profile facts and listing information. Explicit listing skills absent from the profile appear separately in the compatibility view. A score does not establish legal or recruitment eligibility.

## Verification

| Check | Status | Evidence |
| --- | --- | --- |
| JOB-AUDIT-001 scheduler authorization and pause | PASS | Live protected cron returned 401 without a scheduler credential, then 200 with paused state and zero enqueued when authorized. SQL regression also passed due dispatch, pause/resume, disabled-provider handling, interval, duplicate enqueue and duplicate claim assertions. |
| JOB-AUDIT-001 Admin save and reload | PASS | Authenticated Chrome reached the actual Admin page, saved a five-minute interval, reloaded it, clicked Pause and confirmed the paused state in local Postgres. Test settings were restored. |
| Public catalog expiration and samples | PASS | Anonymous reads saw zero expired records and zero sample records. The scheduler function was denied to the anonymous role. |
| Global sort | PASS | Two live local SQL pages returned 40 distinct listing IDs and zero salary-order inversions within currency. |
| Public filter state, keyboard and layout | PASS | Chrome used actual catalog data at 1440, 1024, 768, 390 and 320 px. Observed columns were 3, 3, 2, 1 and 1 with no document overflow. Enter and Escape restored focus. Search survived reload and manual refresh returned records. Advancing Chrome’s clock by 61 seconds also triggered a real 200 catalog request with 20 rows. No uncaught browser errors were captured. |
| Public HTTP status | PASS | Isolated Chrome received 200 for an existing listing and 404 with `X-Robots-Tag: noindex` for both an absent valid UUID and a malformed identifier. The job-specific proxy uses the existing anonymous RLS boundary and falls back to the normal detail route when the data source times out. |
| Candidate job board and ownership | PASS | Chrome used real Supabase password sessions for two disposable users. Save, reload, unsave, database persistence and isolation from the second candidate passed. The official apply link and job-specific CV and cover-letter links had the expected targets. No application was submitted. |
| Full AI or application workflows | NOT TESTED | The handoff controls were verified. AI-generated document content, exports, persisted application status transitions, provider fallback, and government eligibility reasoning were not exercised end to end. |
| Full test suite | PASS | `npm test` passed 136 of 136 tests. The SQL scheduler regression ran separately inside a rollback transaction. |
| Static checks | PASS | Targeted ESLint and project TypeScript checks passed. |
| Production build | PASS on the integration and 404 snapshots | `CI=true npm run build` succeeded in an isolated copy with hosted credentials excluded, including the 404 routing change. The subsequent compatibility gap display is covered by the matching regression and targeted static checks. |

The in-app Codex browser service returned a local access error. Browser evidence came from an isolated Google Chrome context on `localhost:3001`. The manual server on port 3000 was untouched. The original candidate login UI was configured for local demo aliasing, so the test used actual Supabase password authentication for its two disposable fixture accounts. No mock provider response was used. Some warm and cold development requests encountered local Supabase statement timeouts under simultaneous build and browser verification. This did not prevent the listed successful retests. No production performance claim is made.

## Outstanding scope

Opening official search links remains the supported option for sources requiring approval or without a validated public interface. Direct integration and paid quota tests require their respective contracts and credentials. The Admin page uses environment-supplied secrets and explicit Sync Now, alongside the recorded feed and queue results. A separate credential editor, non-ingesting Test Connection action and per-provider API quota accounting are outside the delivered changes. Hosted scheduler delivery and deployment were not performed. The tested local schema is applied. The local CLI migration history repair attempt could not connect through the forwarded PostgreSQL port, so the versioned migrations should still be checked in migration history before promotion.
