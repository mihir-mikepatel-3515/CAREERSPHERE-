# Step A · Intelligent Job Finder

## Baseline

The local catalog contains 21,412 rows from 13 sources, of which 20,979 have active status and 432 have expired status or a passed deadline. The adapter registry has 22 entries. Source counts are Himalayas 8,348, Greenhouse 3,718, JobTech 3,685, Jobicy 1,728, Ashby 1,572, We Work Remotely 602, Arbeitnow 599, RemoteJobs.org 456, Lever 410, Remote OK 183, SmartRecruiters 94, Remotive 14 and CareerSphere 3. These are database counts. Inherited rows do not prove active availability.

The existing public discovery RPC, ingestion adapters, queue, saved jobs and application flows remain in place. The old candidate board ranked a window of 100 source rows, with matching information derived from a profile mirror. The Step A path reads the selected available career profile and its owner-scoped preferences, checks eligible inventory, and sorts recommendations before building pages and counts. The separate public catalog remains available for browsing.

## Reference review

- The modular adapter and aggregator structure aligns with the existing CareerSphere registry. No Ever code was copied. [Ever Jobs](https://github.com/ever-co/jobs)
- Existing PostgreSQL text search remains in use. Hybrid reciprocal rank fusion and pgvector were reviewed. The recommendation path does not claim semantic similarity. [Supabase hybrid search guide](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/ai/hybrid-search.mdx), [pgvector](https://github.com/pgvector/pgvector)
- Employer board source identity builds on the existing structured adapter. No third-party recruitment application API is called. [Lever Postings API](https://github.com/lever/postings-api)
- Supported geospatial queries use PostGIS geography distance with stored workplace coordinates. The existing directory estimates distance only from known city points. No source code from PostGIS was copied. [PostGIS](https://github.com/postgis/postgis), [Supabase PostGIS guide](https://supabase.com/docs/guides/database/extensions/postgis)

## Implementation

- The versioned migration adds original publication, source sync and verification timestamps, evidence, canonical application identity, a private Admin verification history, profile preferences with a composite ownership foreign key, settings revisions and supporting indexes. Existing rows remain pending until verified. Dates inherited from the old catalog are not promoted to reliable source dates.
- The worker preserves the existing adapter registry. Official employer board and government feed records can carry source provenance. URLs with missing or ambiguous destinations stay outside recommendations. The strict query groups exact canonical application URLs, keeping requisitions with distinct URLs separate. Source records and historical IDs remain available.
- Eligibility gates include vacancy age/deadline/verification recency, mandatory skills and experience, posted qualifications/certifications and language, explicit remote geography, work authorization, workplace, and candidate preferences. Employment months are merged over overlapping intervals. Explicit internship, trainee and apprentice positions are excluded. Strict salary filters require a comparable disclosed amount and supported period.
- Default weights are skills 30, experience 20, role 15, location 15, and 5 each for workplace, salary, education and employment. Unknown criteria contribute no points. Both evidence coverage and raw score must be at least 80. The threshold is applied before counts and paging. No rounded score determines visibility.
- Closed vacancies and strict requirements are excluded before counting. A stateful translation lease is processed by the existing scheduled worker for Swedish JobTech listings, one at a time when the matching translation setting is enabled. The original description remains authoritative, and generated text is rejected if it changes figures or URLs. The gateway call is bounded and uses the existing free-provider policy.
- Candidate Job Finder uses the strict path by default. It includes profile preferences, a compatibility dialog, evidence labels, date and deadline display, existing saved/apply/CV handoffs and an empty state with no unrelated recommendations. The submitted natural-language filter syntax only accepts recognized clauses. Contradictory explicit selections return a validation error.
- Admin Job Intelligence exposes current configuration, revisioned history, verification queue and catalog status counts with a manual evidence review action. Configuration writes use revision checking. Suitability and the minimum 80% floor are enforced regardless of Admin configuration. No profile edits are performed by the preferences path.

## Verification

- Independently counted the pre-existing local catalog and verified that the new migration initially placed all 21,412 rows in pending with zero seeded verified recommendations. This is expected for inherited evidence.
- Seven deterministic Step A regression tests cover overlapping dates, strict eligibility, closed/expired/undated exclusion, thresholds, report scoring, natural filters, canonical keys and missing original publication.
- Full unit suite passed 143 tests. Targeted ESLint and TypeScript checks passed.

## Limits

The import pipeline currently extracts limited deterministic requirements and records explicit verified adapter evidence. Automated revalidation across every provider, detection of arbitrary HTTP-200 closure pages, corroborated cross-source evidence, and batch verification of inherited records remain open. Canonical results are grouped by exact verified application URL. A complete source-reference graph and independent corroboration are not delivered. The API has a bounded verified-inventory scan. Result cursors carry the last ordered vacancy and a snapshot fingerprint, and expire when the ordered result set, profile selection, filters or configuration revision changes. The pgvector embedding and hybrid-search paths, broader language support, background matching caches, further Admin preview and recalculation controls, and full acceptance coverage remain pending. No changes were made to hosted Supabase, Step B, or CSS redesign scope.

## Local acceptance and live sources

- **Headed Chrome, PASS.** Playwright ran with `headless:false` and `slowMo:300` against `localhost:3001`. The first run reached the candidate API but the dev server stopped before rendering. The isolated server was restarted and the final expanded run passed in 40.1 seconds. The test runner launched from Codex. It did not launch through Antigravity’s terminal.
- **Candidate, PASS within fixture scope.** The strict API returned one 100% React vacancy, excluded a separate ten-year vacancy, a closed listing, and an Ahmedabad listing for a Surat filter, and collapsed the duplicate application URL. Chrome opened the explanation and saved preferences. Switching to a Medical Officer profile produced zero recommendations and separate preferences.
- **Admin, PASS within fixture scope.** A candidate received 401 on the Admin API. An authorized Admin set the minimum to 90%, reloaded and saw the saved value. The candidate then saw zero results for an 85% vacancy. The fixture records, test account and temporary settings changes were cleaned up.
- **Genuine ingestion, PASS.** The official Swedish employment API returned five test-sample records with employer, posting date and canonical URL. Its official detail endpoint returned the same job ID with an open status. The existing local authorized JobTech worker imported 65 plus 82 genuine listings, with zero failures across the two units. The resulting database contains **21,559 indexed rows**, **21,124 active-status rows**, **432 expired rows**, **147 active verified government rows**, **21,412 pending rows** and **zero rows recorded as suspicious or rejected**. A zero flagged count reflects stored flags, not a completed audit of all URLs.
- **Translation, partial.** A rolled-back PostgreSQL check claimed one Swedish job. Unit tests rejected altered figures and URLs. No live gateway translation was verified and no translated rows were present at the end of the test.
- **Database authorization, PASS.** Anonymous translation lease calls and authenticated direct verified-inventory RPC calls had no execute privilege. The migration depends on the existing multi-profile migration `20261231123000_multi_profile_workspace.sql`, which is already applied locally and belongs to the existing in-progress work. Keep that prerequisite when promoting the changes. No hosted changes were made.
- **Performance, measured fixture only.** First and warm matching spans were 420 ms and 44 ms. Warm HTTP latency was 147 ms. This was a 20-row response path with controlled fixtures, not an indexed-catalog load test. The earlier 193–230 ms baseline came from the previous public search report and measures a different workload.

- **Production build, PASS.** `CI=true npm run build` compiled successfully and generated 136 routes in an isolated copy without hosted credentials.
