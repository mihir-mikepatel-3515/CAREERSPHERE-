# Step A · Intelligent Job Finder

## Baseline

The local catalog contains 21,412 rows from 13 sources, of which 20,979 have active status and 432 have expired status or a passed deadline. The adapter registry has 22 entries. Source counts are Himalayas 8,348, Greenhouse 3,718, JobTech 3,685, Jobicy 1,728, Ashby 1,572, We Work Remotely 602, Arbeitnow 599, RemoteJobs.org 456, Lever 410, Remote OK 183, SmartRecruiters 94, Remotive 14 and CareerSphere 3. These are database counts. Inherited rows do not prove active availability.

The existing public discovery RPC, ingestion adapters, queue, saved jobs and application flows remain in place. The old candidate board ranked a window of 100 source rows, with matching information derived from a profile mirror. The Step A path reads the selected available career profile and its owner-scoped preferences, checks eligible inventory, and sorts recommendations before building pages and counts. The separate public catalog remains available for browsing.

## Reference review

- The modular adapter and aggregator structure aligns with the existing CareerSphere registry. No Ever code was copied. [Ever Jobs](https://github.com/ever-co/jobs)
- The recommendation path combines PostgreSQL text search with pgvector cosine similarity for keyword queries. Compatibility and mandatory eligibility remain independent of retrieval. [Supabase hybrid search guide](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/ai/hybrid-search.mdx), [pgvector](https://github.com/pgvector/pgvector)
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

## Hybrid search, revalidation and translation

- `20261231125000_job_intelligence_enrichment.sql` adds service-only pgvector embeddings, source corroboration, vacancy check leases and an Admin metrics RPC. It follows the existing multi-profile and job-intelligence migrations.
- Keyword discovery accepts lexical matches or English MiniLM cosine similarity of at least 0.55. Explicit filters, vacancy validity, mandatory eligibility, evidence coverage and the raw 80% floor still apply. Final ranking still starts with compatibility. Original and current translated text are searchable. An edited source invalidates cached translations and vectors until processing catches up.
- Embeddings are generated with the existing Transformers.js dependency, in batches of up to 16, and keyed by model and a fingerprint of the relevant source and translated fields. Queries use the local CPU model. The cold or unavailable model path falls back to text search. The verified inventory uses exact vector comparisons, which avoids approximate-nearest-neighbor recall error for the current inventory.
- The scheduled worker and authorized Admin share a bounded revalidation queue. It reads official JobTech, Greenhouse and Lever detail APIs only. Confirmed closure, including explicit closed status on HTTP 200, expires the vacancy. Provider errors retain the last good evidence. Conflicting identity or redirects go to the review queue. The check cannot overwrite a newer catalog or Admin update.
- Corroboration requires an official vacancy anchor, a distinct recent provider and source URL, an identical canonical application URL, employer, title, location, salary and deadline, and source publication dates within 24 hours. A mirror does not independently become eligible. The Admin cross-verified queue shows the added source references.
- The Swedish JobTech translation worker tries the configured free gateway and then a locally staged OPUS-MT model. Original content stays visible. A changed figure or URL causes rejection. The local fallback bounds input size. The Admin page shows verified and pending counts, duplicate URLs, current translation and embedding counts, provider totals and processing results.
- Models are runtime assets, excluded from Git. To provision the local Transformers.js cache on a worker host, run this one-time command from the application root with approved outbound model download access. Stage the same cache with the worker for restart persistence.

```sh
node --input-type=module -e 'import { pipeline } from "@huggingface/transformers"; await (await pipeline("feature-extraction","Xenova/all-MiniLM-L6-v2",{dtype:"q8"})).dispose(); await (await pipeline("translation","onnx-community/opus-mt-sv-en",{dtype:"q8"})).dispose()'
```

- Model documentation and attribution. [MiniLM-L6-v2 ONNX](https://huggingface.co/Xenova/all-MiniLM-L6-v2), [OPUS-MT Swedish to English, CC BY 4.0](https://huggingface.co/onnx-community/opus-mt-sv-en)
- Provider details documentation. [JobTech JobSearch](https://jobsearch.api.jobtechdev.se/), [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html), [Lever Postings API](https://github.com/lever/postings-api)

## Remaining limits

Historical rows without source evidence stay pending. Automated verification covers three official JSON detail formats, with JobTech used for the live check. Other providers still depend on authorized ingestion and review. Generic HTML closure classification, unrestricted multi-language translation, semantic indexing of untranslated foreign text, full AI extraction and employer identity verification for third-party-only sources remain open. Cross-checking deliberately requires exact evidence and leaves ambiguous matches pending for review.

Candidate matching still scans a bounded verified inventory before paging. A larger verified catalog will need a measured ranking and indexing plan. Profile-specific result caches, advanced Admin preview and recalculation UI, and broader acceptance cases remain open. The public browsing flow is separate. No hosted database or Step B changes were made.

## Local acceptance and live sources

- **Headed Chrome, PASS.** Playwright ran with `headless:false` and `slowMo:300` against `localhost:3001`. The first run reached the candidate API but the dev server stopped before rendering. The isolated server was restarted and the final expanded run passed in 40.1 seconds. The test runner launched from Codex. It did not launch through Antigravity’s terminal.
- **Candidate, PASS within fixture scope.** The strict API returned one 100% React vacancy, excluded a separate ten-year vacancy, a closed listing, and an Ahmedabad listing for a Surat filter, and collapsed the duplicate application URL. Chrome opened the explanation and saved preferences. Switching to a Medical Officer profile produced zero recommendations and separate preferences.
- **Admin, PASS within fixture scope.** A candidate received 401 on the Admin API. An authorized Admin set the minimum to 90%, reloaded and saw the saved value. The candidate then saw zero results for an 85% vacancy. The fixture records, test account and temporary settings changes were cleaned up.
- **Genuine ingestion, PASS.** The official Swedish employment API returned five test-sample records with employer, posting date and canonical URL. Its official detail endpoint returned the same job ID with an open status. The existing local authorized JobTech worker imported 65 plus 82 genuine listings, with zero failures across the two units. The resulting database contains **21,559 indexed rows**, **21,124 active-status rows**, **432 expired rows**, **147 active verified government rows**, **21,412 pending rows** and **zero rows recorded as suspicious or rejected**. A zero flagged count reflects stored flags, not a completed audit of all URLs.
- **Translation, partial.** A rolled-back PostgreSQL check claimed one Swedish job. Unit tests rejected altered figures and URLs. No live gateway translation was verified and no translated rows were present at the end of the test.
- **Database authorization, PASS.** Anonymous translation lease calls and authenticated direct verified-inventory RPC calls had no execute privilege. The migration depends on the existing multi-profile migration `20261231123000_multi_profile_workspace.sql`, which is already applied locally and belongs to the existing in-progress work. Keep that prerequisite when promoting the changes. No hosted changes were made.
- **Performance, measured fixture only.** First and warm matching spans were 420 ms and 44 ms. Warm HTTP latency was 147 ms. This was a 20-row response path with controlled fixtures, not an indexed-catalog load test. The earlier 193–230 ms baseline came from the previous public search report and measures a different workload.

- **Production build, PASS.** `CI=true npm run build` compiled successfully and generated 136 routes in an isolated copy without hosted credentials.

## Follow-up local verification

- **Official vacancy checks, PASS for JobTech.** Visible Chrome opened the Admin processing page on `localhost:3001` and confirmed live official vacancy status, persisted results, provider counts and page reload. A rolled-back PostgreSQL exercise confirmed exact source corroboration, rejection of a conflicting location and persistence of confirmed closure. Unit tests exercised a closed job returning HTTP 200 and a temporary provider failure. Live Greenhouse and Lever detail checks remain unverified.
- **Translation, PASS for the sampled Swedish JobTech vacancies.** Visible Chrome triggered two successful translations and PostgreSQL confirmed two persisted English titles and descriptions tied to genuine JobTech rows. One earlier source was rejected and kept its original text. The locally cached Marian model also translated a short Swedish sentence independently.
- **Hybrid retrieval, PASS for the controlled semantic case.** A related query with no full-text match returned the eligible React vacancy after the real model vector was stored. The candidate API kept the closed, geographically excluded and experience-ineligible fixtures out of recommendations. The same Admin worker runs the production embedding path and persisted genuine job vectors locally.
- **Database and permissions, PASS.** The applied migration denied the internal hybrid RPC and corroboration view to authenticated members and the verification lease to anonymous access. The catalog snapshot showed 21,559 indexed, 147 active verified, 21,412 pending and 432 expired, with three completed official checks, eleven current embeddings, two successful translations, and one failed translation. No genuine corroborated combination matched the strict rules in that snapshot.
- **Headed Chrome regression, PASS.** The final Playwright suite passed the authenticated candidate page, compatibility dialog, saved preferences, profile switching, real vector retrieval, Admin indexing, unauthorized action denial, persistence of the Admin threshold and its enforcement. Earlier runs exposed a semantic fixture below the retrieval threshold and a timeout during simultaneous build and translation work. The passing regression and the separate successful live Admin runs cover those paths.
- **Performance.** The candidate fixture run measured 1,531 ms first and 477 ms warm for the server matching span, with 1,018 ms warm HTTP latency. The bound below 500 ms was met for the matching span, but not for that end-to-end HTTP sample. A subsequent corroboration index reduced SQL execution to 47 ms, plus 91 ms planning, in a local prepared-query profile. The indexed SQL measurement is not an HTTP or concurrency benchmark.
- **Regression and build, PASS.** The workspace unit run passed 146 of 146 tests, including three vacancy-enrichment regressions. Targeted ESLint and TypeScript checks passed. An isolated `CI=true npm run build` completed and generated 136 routes without hosted credentials. The credential-free build emitted informational warnings for unconfigured integrations. Local development stayed on port 3001.

## Step A.1 follow-up

Starting commit `bd588ec` on `codex/testing`. The migration `20261231130000_job_intelligence_followup.sql` adds an authenticated, RLS-respecting active-profile snapshot, service-only verification and translation leases, a private Admin preview allowlist, provider verification metrics and a durable recalculation queue. Preview authorization is granted out of band by recording the approved synthetic profile UUID in `job_preview_profiles`. The Admin UI cannot grant itself access to an arbitrary candidate. The browser receives the scoring report and QA label. Settings restoration creates a new revision using the existing stale-write guard. Recalculation uses that revision and persists an eligible count for the authorized QA profile. Candidate recommendations still use the current configuration at request time.

Multilingual ingestion uses authoritative locale tags where present and a conservative text detector for German, French, Spanish, Italian, Dutch, Polish, Portuguese, Swedish, Hindi and Gujarati. A non-English record is submitted to the existing AI gateway only with sufficient language and source evidence. Completed translations are tied to the original-content fingerprint and preserve the original in the candidate UI. The Swedish local fallback remains available and French can use a separately staged OPUS-MT model. Retries use bounded backoff and Admin can retry a failed record. Employer spelling, numeric evidence and URLs are checked automatically. Semantic equivalence of every translated qualification requires review.

Official detail verification now covers JobTech, Greenhouse, Lever, Ashby and SmartRecruiters. Checks use fixed official API origins, compare the posting ID and official application destination, and distinguish temporary unavailability, conflicting redirects and confirmed closure. The official first publication and deadline are preserved when disclosed. Lever `createdAt` is not treated as a publication date. Aggregators and external-only providers still require authorized corroboration or review. The suspicious/invalid-link metric counts stored evidence and policy violations. It does not certify unchecked links.

### Original Step A requirements matrix

| § | Original requirement | Status | Evidence and remaining scope |
|---|---|---|---|
| 1 | Execution scope | PASS | Candidate and Admin Job Finder changes on `codex/testing`, local Supabase and Chrome on 3001. |
| 2 | Inspect existing implementation | PASS | Reused the existing adapters, sync queue, scoring, translation and Admin pages. Independently counted local rows. |
| 3 | Centralized job processing | PARTIAL | Shared ingestion and enrichment services are active. Several third-party sources still lack authorized automated verification. |
| 4 | Complete requirement extraction | PARTIAL | Deterministic extraction and manual structured review remain. The full industry, language, licensing and responsibilities taxonomy is incomplete. |
| 5 | Vacancy verification and freshness | PARTIAL | Official detail checks cover five providers, with separate source dates, deadlines and verification timestamps. Broad HTML and external-only verification remain open. |
| 6 | Cross-platform verification | PARTIAL | Exact canonical link and matching independent source evidence are supported. No genuine matching pair was observed in the local audit snapshot. |
| 7 | Candidate profiles and preferences | PASS | Owner-scoped active profile and saved preferences passed browser switching and persistence checks. |
| 8 | Strict eligibility | PASS | Controlled candidate results excluded excessive experience, unrelated roles, mandatory CA missing, geographic restrictions and closed vacancies. |
| 9 | Intelligent matching | PARTIAL | Deterministic scoring, raw 80% floor, eligibility before counts and two-page deduplication passed. A single database snapshot spanning a multi-batch catalog search and high-volume coverage remain unverified. |
| 10 | Explainable compatibility | PARTIAL | Candidate and Admin use the shared deterministic scoring breakdown and eligibility checks. AI narrative and broader scenario coverage remain open. |
| 11 | Geographical matching | PARTIAL | Exact city, district, state and country filtering and a PostGIS coordinate-radius fixture passed. Broader postal-code/geocoding coverage is unverified. |
| 12 | Advanced search and filtering | PARTIAL | Combined strict filters, natural-language query, salary currency, experience, selected skills and deadlines passed. Currency exchange and every region/workplace combination remain open. |
| 13 | Sorting | PARTIAL | Highest match ordered 100% jobs before 85% with duplicate-free cursor pagination. Alternative sort ordering passed unit coverage. The browser covered the default order and cursor. |
| 14 | English translation | PARTIAL | Requested language detection passed controlled samples. Historical genuine Swedish translations are persisted. Per-language gateway output availability varies and must be verified separately. |
| 15 | Candidate job cards | PARTIAL | The candidate compatibility report and existing card rendering were checked. The connected document and application workflows were outside this focused regression. |
| 16 | Admin matching configuration | PARTIAL | Revisioned settings, weights, restore, authorized single-vacancy preview and background recalculation are supported. Recalculation scope is explicitly authorized QA profiles. |
| 17 | Admin intelligence monitoring | PARTIAL | Provider active/verified counts, outcomes, retries, pending review and queue progress are available. Arbitrary provider link verification remains incomplete. |
| 18 | Database architecture | PARTIAL | Local migration, authenticated snapshot, private Admin tables and service-only queues are implemented. No hosted migration or production-scale validation. |
| 19 | Performance | PASS | Controlled warm HTTP benchmark used ten sequential authenticated requests on 3001. Cold and scope limitations are listed below. |
| 20 | Visible automated tests | PARTIAL | Headed Chrome ran from Codex with slow motion and isolated local credentials. Production-scale and every external language/provider combination remain unverified. |
| 21 | Report and handover | PASS | This report records the implementation, test evidence and limitations. |
| 22 | Step A execution boundaries | PASS | Step B and hosted services were outside the execution scope. |

### Step A.1 evidence

- **Visible Chrome.** The isolated suite passed with a real local candidate and authorized Admin. Coverage included natural-language and combined filters, PostGIS radius, a rejected currency and skill filter, expiry and missing deadlines, a 21-job result across two cursor pages, and one lower score on the second page. The candidate profile switch returned zero matches for the unrelated Medical Officer profile. The React QA profile had one 100% match in the main fixture query and 21 matches in the separate pagination fixture query. Units test 79.99 and 80 directly. Admin exercised preview with a failed experience requirement, access denial for an unapproved profile, completed background recalculation, invalid weights, persisted new thresholds and restore from history. Controlled fixture accounts and rows were removed.
- **Ten warm HTTP requests.** The passing run recorded 80.5 ms median, 320 ms P95 and 320 ms maximum using nearest-rank P95. The first request took 2,458 ms. A separate run recorded 91 ms median, 147 ms P95 and maximum, with a 2,939 ms first request. The passing run’s warm spans were authentication 10–46 ms, rate limiting 3–15 ms, active profile 5–18 ms, database 10–66 ms, scoring 0–3 ms and serialization 0 ms at millisecond precision. Settings and profile reads run in parallel. The benchmark used authenticated local filtered HTTP requests without a keyword. The headed semantic regression exercised vector retrieval separately. These results do not establish cold-model cost, production concurrency, or browser duplicate-request counts.
- **Official live records.** Greenhouse Stripe, Lever Zoox, Ashby Linear, and SmartRecruiters Bosch each returned an open outcome through the authorized local Admin route, with the application URL corroborated by the official payload. Greenhouse, Ashby and SmartRecruiters disclosed publication timestamps. Lever did not. The existing local Stripe, Zoox and Linear records retained their verification updates. The disposable Bosch row was removed after the persistence check. Official API redirects and confirmed HTTP 200 closure are covered in fixtures. An arbitrary third-party employer’s HTML apply form and its availability were not certified. [Greenhouse](https://docs.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api), [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api)
- **Catalog after fixture cleanup.** Local Supabase held 21,559 indexed, 150 verified open, 432 expired, 21,409 pending, zero stored invalid-link flags, zero duplicate canonical URLs, zero cross-verified vacancies, two saved translations and one failed translation. Six official checks were retained. There were zero leftover QA listing or preview authorization rows. The open count includes source-verified listings without a date and older vacancies that the candidate freshness filter excludes.
- **Provider active / verified open.** Arbeitnow 599 / 0, Ashby 1,518 / 1, CareerSphere 0 / 0, Greenhouse 3,606 / 1, Himalayas 8,320 / 0, Jobicy 1,728 / 0, JobTech 3,783 / 147, Lever 399 / 1, RemoteJobs.org 456 / 0, Remote OK 183 / 0, Remotive 14 / 0, SmartRecruiters 94 / 0 and We Work Remotely 424 / 0. Active flags are catalog state. The disposable SmartRecruiters success is browser evidence outside the retained catalog count.
- **Permissions.** Authenticated users had no direct Admin preview table access or translation-claim permission. Anonymous callers had no active-profile snapshot permission. Chrome independently confirmed candidate access denial to the Admin endpoint.
- **Translation queue.** A rollback-only PostgreSQL test passed the French lease, concurrent claim denial, explicit retry, incremented attempt count and unchanged-content cache. The first genuine French gateway attempt failed and stored its failure without replacing the source. For the local French fallback, stage the q8 model from the application root with `node --input-type=module -e 'import {pipeline} from "@huggingface/transformers"; await (await pipeline("translation","Xenova/opus-mt-fr-en",{dtype:"q8"})).dispose()'`. Model weights are runtime assets. [French OPUS-MT ONNX conversion](https://huggingface.co/Xenova/opus-mt-fr-en), [Helsinki-NLP base model, Apache 2.0](https://huggingface.co/Helsinki-NLP/opus-mt-fr-en)
- **Regression.** 151 workspace unit tests passed, including five new Step A.1 regressions. Targeted ESLint, TypeScript and the credential-free production build passed. The production build emitted expected warnings for integrations requiring credentials.
- **French fallback outcome, PARTIAL.** The staged local model translated a short independent French input. The genuine Bosch vacancy still returned a recorded translation failure in headed Chrome after the fallback was available. An independent replay found that the fallback changed numeric evidence. The app preserved the original, and the disposable row was cleaned up. Working end-to-end French vacancy translation and live output in the other newly detected languages remain unverified.

## Step A final verification

Continuation of `741ff2d` on `codex/testing`. The local migration `20261231131000_job_intelligence_final.sql` makes matching consume one SQL inventory snapshot before applying candidate-side eligibility, ranking, totals and pagination. It adds recent-revalidation exceptions for official government and explicitly approved long-running listings with an open deadline, tightens conflicting source evidence checks, and adds service-only paginated Admin statistic drill-downs. Historical source rows, saved jobs and application relationships retain their IDs.

The translation worker now masks factual values before calling the configured AI gateway or a staged local model. It restores a marker only in its original sequence and field. Changed, added, duplicate or missing markers and changed numeric or URL evidence cause rejection. A language guard rejects substantive non-English output even when every marker survives. Original content remains stored separately. The Gujarati glossary preserves the compensation label whose literal model output was incorrect. Models are local runtime assets. [French OPUS-MT conversion](https://huggingface.co/Xenova/opus-mt-fr-en), [multilingual M2M100 conversion](https://huggingface.co/Xenova/m2m100_418M), [MIT-licensed multilingual base model](https://huggingface.co/facebook/m2m100_418M)

The Candidate page adds exact structured filters with persisted chips, postal code matching against disclosed values, optional profile-specific experience requirements, hourly salary annualization when weekly hours are disclosed, and clearer salary, location, workplace, education and eligibility explanations. The strict job-detail dialog now uses the strict scoring response shape, which fixes a crash exposed by the Chrome action test. Saved-job actions can use the authenticated candidate session after the local profile cache is absent. Existing resume and cover letter links stay within their established handoffs.

### Final 22-section matrix

| Original section | Status | Verified result or outstanding requirement |
|---|---|---|
| 1. Scope | PASS | Candidate and Admin Job Finder, local Supabase, Codex-launched visible Chrome on 3001. |
| 2. Existing implementation | PASS | Reviewed the requested reports, history, provider adapters and mandatory references. |
| 3. Centralized processing | PARTIAL | Existing background queue and new bounded feed checks cover registered adapters. Full automated mandatory-requirement extraction remains incomplete. |
| 4. Requirement extraction | PARTIAL | Numeric experience, documented qualification, salary hours, postal code and work-mode handling are deterministic. Full taxonomy extraction and review remain open. |
| 5. Dates, validity and freshness | PASS | Undated, expired and closed fixtures stay out of strict results. Official source dates and bounded long-running exceptions are exercised in regression tests. |
| 6. Cross-source verification | PARTIAL | Exact canonical identity and contradictory description, dates, location or experience are checked. A genuine corroborated pair was not observed in the retained catalog. |
| 7. Candidate profiles and preferences | PASS | Real local profile switching, profile-specific preferences, and isolated role fixture recommendations passed. |
| 8. Strict eligibility | PASS | Excess experience requirements, incompatible roles and geography, missing qualifications and unresolved jobs were excluded. |
| 9. Intelligent matching | PARTIAL | Raw 80% floor, hybrid pgvector retrieval, single-snapshot inventory, evidence coverage and deterministic weighting passed. Broad AI-assisted interpretation of unstructured eligibility remains incomplete. |
| 10. Compatibility explanation | PASS | Candidate and Admin use the same scoring and show source-backed evidence and excluded criteria. |
| 11. Location intelligence | PARTIAL | Exact city, district, state, country, postal code and PostGIS radius passed controlled checks. Countrywide postal-code geocoding and broader remote eligibility validation remain open. |
| 12. Filtering and natural language | PASS | Natural-language and combined structured queries, strict salary/experience, filter chips, and exact postal-code filtering passed scoped regression. |
| 13. Ranking and pagination | PASS | Thresholds and eligibility precede totals and paging. A 21-row candidate fixture paged without duplication, with highest matches first. Explicit sorts passed units. |
| 14. Translation | PARTIAL | The genuine French failure was fixed. Live employer samples and controlled language results are separated below. Full semantic validation across arbitrary source text remains incomplete. |
| 15. Candidate cards and actions | PARTIAL | Existing candidate actions and destination handoffs were checked locally. Production application submission and generation upgrades remain outside Step A. |
| 16. Admin configuration | PARTIAL | Weights, minimum threshold, history restore, authorized preview and background recalculation passed. Recalculation is constrained to explicitly authorized QA profiles. |
| 17. Admin monitoring | PARTIAL | Filtered statistic drill-downs, provider probes, verification, translation monitoring and recalculation durations are available. Provider-wide final application URL checks remain incomplete. |
| 18. Database and security | PASS | Local migration and scoped RLS/role tests passed. Candidate identities and historical source row IDs are preserved. |
| 19. Performance | PASS | Ten authenticated warm requests met the 500 ms P95 target in local fixture runs. High-concurrency production performance was outside this measurement. |
| 20. Browser acceptance | PARTIAL | Headed Candidate and Admin acceptance and isolated live source checks ran on 3001. External credential-gated feeds and some genuine locale samples were unavailable. |
| 21. Report and delivery | PASS | Matrix, local data counts, dependencies, performance, and steps tested are recorded. |
| 22. Execution boundaries | PASS | Changes are scoped to Step A on the local testing branch and isolated development environment. |

### Provider registry audit

The read-only Admin probe uses the configured adapters and rate protection. It validates returned employer, title, source ID and HTTPS recruitment link structure. It does not independently verify an external application page or turn a mirror into a recommended vacancy. During the recorded probe, SmartRecruiters returned 10 valid rows, RemoteJobs 48, Jobicy 50, Lever 31, Ashby 875, Himalayas 20, RemoteOK 100, Remotive 9, Arbeitnow 300 and We Work Remotely 93. The default Greenhouse board returned 404, The Muse returned 403, and the JobTech feed request was unavailable. Separately verified official Greenhouse Stripe and JobTech vacancy detail responses are retained in earlier local evidence. Lever, Ashby and SmartRecruiters also had separate successful official vacancy checks.

Adzuna, Jooble, Freelancer, Upwork, Naukri, National Career Service, Anubandham, government feeds and configured RSS lack authorized local key, partner or feed configuration. These checks are blocked. Same-URL canonical grouping retains separate source histories. Generic recruitment HTML, redirects that require external identity corroboration, and unsupported sources still need authorized review rather than automatic promotion.

### Translation and matching evidence

- The genuine SmartRecruiters French vacancy persisted an English translation with its exact factual values, where both earlier worker attempts had failed. Official multilingual vacancies were tested separately from the QA fixtures.
- A compact French and Swedish local model and MIT-licensed M2M100 fallback require a staged Transformers.js runtime cache. The application uses the existing gateway first. For local provisioning, use the existing French and Swedish model commands above and `node --input-type=module -e 'import {pipeline} from "@huggingface/transformers"; await (await pipeline("translation","Xenova/m2m100_418M",{dtype:"q8"})).dispose()'`.
- The candidate matrix uses a Junior React role and isolated Senior Full Stack Developer, Graphic Designer, Business Analyst, fresher QA Analyst and Retail Store Supervisor roles. Each fixture profile returned exactly its suitable role within the corresponding fixture query. The Medical Officer negative profile returned zero for the React query.
- A separate candidate fixture returned an eligible raw 80% score and was hidden at an 80.01% requested threshold. Unit tests covered 79.99%. The 21-row fixture verified exact totals across two pages after eligibility and duplicate filtering.
- **Genuine English translations:** French, German, Spanish, Portuguese and Dutch SmartRecruiters employer notices persisted through the live verification and translation worker. The recorded numeric and URL evidence remained identical. Italian and Polish notices were unavailable in the bounded genuine sample. Controlled German, Spanish, Italian, Portuguese, Dutch, Polish, Swedish, Hindi and Gujarati texts passed the local persistence and numeric checks. The initial Gujarati run rendered the compensation label as “score.” The glossary corrected the label to “salary” in the retest, although word order remained awkward. English accuracy across unrestricted Gujarati vacancies is unverified.
- **Candidate actions:** Visible Chrome checked a detail dialog, verified external application and resume handoff URLs, saved and removed the fixture in local Supabase, and opened and closed the application tracking modal. A separate controlled fixture showed the stored translation on the candidate card and the original text behind View Original. No real employer application was submitted.
- **Candidate/Admin acceptance:** The final headed Chrome suite passed all six matching profiles, closed/expired and undated exclusion, preference restoration, candidate denial to Admin routes, filtered metric drill-downs, two Admin queue pages, authorized preview, queued recalculation, invalid weights and settings restore. A rollback-only integration run confirmed recently verified government listings with future deadlines, closure and undated exclusion, correct expired-record drill-down and service-only access.
- **Final performance:** Ten authenticated warm requests had 112 ms median, 217 ms nearest-rank P95, and 217 ms maximum. The first route request was 490 ms in the running development process. An earlier run observed a 1,031 ms first request and 67.5 ms median / 117 ms P95 warm. Fresh-process cold startup and production load were not benchmarked. The eligibility calculation remains live for each inventory snapshot; a separate per-profile result cache is not implemented.
- **Final catalog after cleanup:** 21,559 indexed, 150 verified open, 21,409 pending, 432 expired, zero stored invalid-link flags, zero duplicate canonical URLs, zero cross-verified, two retained translations, and one retained translation failure. Six official detail checks and eleven current embeddings remain. Genuine notices imported solely for this test were removed, so the retained translated and verified counts do not include their successes. Zero fixture jobs and QA preview authorizations remained in the cleanup check.
- **Final automated verification:** 155 workspace unit tests, targeted ESLint and TypeScript, the isolated production build with 136 routes, and the authenticated headed Playwright suite passed. The production build used an isolated copy without hosted credentials.

### Remaining conditions

**Technical:** Broad extraction and verification of unstructured mandatory requirements, comprehensive postal geocoding, genuine cross-platform pair verification, and persistent per-profile recommendation caching remain incomplete. Strict recommendations still fail closed when the underlying evidence is inadequate. Wide Gujarati semantic quality remains unverified despite the passing controlled compensation check.

**External:** Nine adapters lack authorized local credentials or approved feed configuration. The Muse returned 403, the first configured Greenhouse board returned 404, and the JobTech feed probe was unavailable. The latter two providers had separately verified official vacancy details. Genuine notices for all supported locales were not available in the bounded source sample.

**STEP A FINAL STATUS — INCOMPLETE.** The verified changes are scoped to Step A. Local Supabase has the migration, and port 3001 remains available for manual verification.

## Remaining-tasks follow-up

The current branch contains `aa4d183` after the requested `741ff2d` baseline. The existing French factual protection, successful translation cache, original-content view, and Admin retries were carried forward. No translation redesign was needed. This follow-up verified the previously missing genuine Italian and Polish locale samples from the same official Accor employer feed. Both notices persisted as English translations in local Supabase with exact numeric and URL evidence. Earlier genuine French, German, Spanish, Portuguese and Dutch results remain the evidence for those locales. [SmartRecruiters Posting API](https://developers.smartrecruiters.com/docs/posting-api)

### Publisher corroboration

- Admin can check a supported publisher vacancy against an exact public Greenhouse or SmartRecruiters posting. The worker calls only the official ATS JSON endpoint. It compares requisition and destination, employer, title, available location, publication date and deadline. Missing publication, contradictory evidence, inaccessible responses and an expired deadline do not permit promotion.
- The publisher URL and row ID remain intact. Successful checks store separate employer evidence. A second, recorded Admin review is required before the matching engine can consider a publisher vacancy. Approval keeps the official publication timestamp, application URL and verification time. Refreshing identical publisher material keeps the existing employer proof without extending its age or deadline. A material source change leaves the row pending.
- The existing background verification cycle can recheck a previously corroborated filing against the same employer link. The service-only lease shares rate protection and blocks duplicate claims. Confirmed closure or conflict on that previously linked posting removes it from active recommendations. A temporary upstream failure does not extend freshness.
- Explicit mandatory language and work authorization clauses now reach structured review fields. Preferred language wording remains optional. This does not automate interpretation of an entire advertisement.
- A bounded read of authorized feeds inspected 424 RemoteOK, Jobicy, Arbeitnow and Remotive rows. None contained a specific Greenhouse or SmartRecruiters reference in the inspected application and description fields. The headed acceptance scenario paired a **genuine SmartRecruiters vacancy** with a **disposable publisher fixture**. No genuine publisher-employer pair was promoted based on this test. Publisher-specific link restrictions and unsupported ATS or government formats still require authorized evidence. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html), [Himalayas application-link terms](https://himalayas.app/terms)

### Changes to the open matrix entries

| Original section | Status | Current evidence |
|---|---|---|
| 3. Centralized processing | PARTIAL | The existing background worker now leases and rechecks known official corroboration links. Generic partner-only sources still need authorized evidence. |
| 4. Requirement extraction | PARTIAL | Explicit language and work authorization phrases are extracted with regression coverage. Broad free-text interpretation still requires review. |
| 6. Cross-source verification | PARTIAL | Employer ATS corroboration, review gates and refresh handling are implemented. The bounded live feeds did not supply a qualifying independent publisher pair. |
| 9. Intelligent matching | PARTIAL | The 80% floor and strict requirements are preserved. General profile-specific result caching and unstructured eligibility inference remain open. |
| 11. Location intelligence | PARTIAL | No changes to candidate geography were needed for this follow-up. National postal geocoding and broader remote geography remain open. |
| 14. Translation | PASS | All seven requested European languages now have genuine employer notice evidence. The title/description accuracy safeguards and original-content retention remain in place. |
| 15. Candidate cards and actions | PARTIAL | Existing candidate actions remain covered by the previous verification. This follow-up verifies recommendation gating for the corroborated row. |
| 16. Admin configuration | PARTIAL | Employer corroboration and review use the existing Admin permissions. Large-scale recalculation remains limited to authorized QA profiles. |
| 17. Admin monitoring | PARTIAL | Employer evidence is recorded and available to the review workflow. Universal third-party application-page verification remains unavailable. |
| 20. Browser acceptance | PARTIAL | Affected local workflows used visible Chrome with 300 ms slow motion. Credential-gated providers were outside the available local scope. |

The unchanged entries in the earlier 22-section matrix retain their previous evidence.

### Follow-up verification and limits

- Visible Chrome on `localhost:3001` with `slowMo: 300` verified the new Admin action against a genuine Accor posting and a disposable Arbeitnow fixture. The employer evidence retained the exact official publication instant, application link and undisclosed deadline. A real candidate session received no recommendation while the fixture was pending or awaiting requirements review. The same candidate received the fixture at exactly 80% after approval. The test also covered denied unauthorized access, attempted publication-date substitution, unchanged publisher refresh preserving the earlier verification time, and a material location change invalidating approval.
- A rollback-only local SQL test verified the scheduled recheck, duplicate lease protection, and lack of authenticated execute permission. Disposable records were removed. The retained catalog still has 21,559 indexed, 150 verified open, 21,409 pending and 432 expired vacancies.
- 158 unit tests, targeted ESLint, TypeScript and a production build generating 136 routes passed. The isolated build used no hosted credentials.
- The first ten-request performance sample had a 360 ms median and 846 ms P95 during parallel checks. A quieter ten-request run had a 106.5 ms median and 583 ms P95. The final 20-request sample had a 71.5 ms median, 109 ms P95 and 113 ms maximum. The slowest measured requests spent 52–58 ms in the database phase and under 1 ms in scoring. The candidate scoring algorithm and inventory query are unchanged.

**Technical limits.** The verification path covers exact public Greenhouse and SmartRecruiters employer references reached through an authorized Admin review. Other official formats, countrywide geocoding, broad mandatory-requirement interpretation, and a persistent profile-specific recommendation cache remain open. The publisher is kept out of strict recommendations when the applicable evidence is missing.

**External limits.** Publisher feeds may omit the exact employer requisition or original deadline. The observed 424 authorized sample rows provided no matching ATS reference. Existing partner credentials, publisher link conditions, and authorization for sources outside the reviewed public APIs still apply.

**STEP A STATUS — INCOMPLETE.** The corroboration flow and the missing genuine language checks are complete within the supported scope. The technical and external limits above remain open.

## Employer-format completion follow-up

This follow-up starts from `4e583d7`. Verified employer evidence and publisher review remain separate. The 80% candidate floor, matching model, translation pipeline and candidate request path are unchanged.

| Original section | Status | New verification |
|---|---|---|
| 3. Centralized job processing | PARTIAL | The existing worker can recheck exact Lever, Ashby and authorized employer JobPosting links. New evidence stores the canonical application destination and original verification link separately. Unsupported partners still need authorized evidence. |
| 4. Requirements extraction | PARTIAL | Admin can read the employer description and adopt extracted requirements before editing and approving them. A changed employer description returns the listing to requirements review on recheck. Broad automated interpretation of free text still needs work. |
| 5. Freshness and vacancy verification | PASS | Checked named employer postings against original dates, deadlines and exact application destinations. Fixture regressions cover explicit closure on HTTP 200, missing postings, redirects, date conflicts, expired deadlines, unconfigured hosts and transient provider errors. |
| 6. Cross-platform verification | PARTIAL | Compared genuine Jobicy, Arbeitnow and Remotive listings with official employer board records. The locally reviewed Ashby approval path works. No genuine publisher record from this bounded review met the strict freshness gate. |
| 16. Admin matching configuration | PASS | The new vacancy review uses the existing Admin session and database review service. Prior matching settings and recalculation evidence still apply. |
| 17. Admin monitoring | PARTIAL | The new workflow can open a specific stored publisher URL and display exact employer links and extracted requirements. Authorization for employer-hosted pages and unsupported partner sources remains per source. |
| 18. Database and security | PASS | The local migration extends the service-only recheck lease. It retains prior evidence and preserves each publisher row, source URL and application history. |
| 20. Browser acceptance | PARTIAL | The affected candidate and Admin lifecycle is covered in headed Chrome on isolated local Supabase. No live employer-hosted HTML domain was configured for the local test. |

The other original matrix entries retain their earlier results.

### Admin workflow and operational configuration

1. Open **Job intelligence** and find the vacancy by its exact stored publisher URL or in the existing review queue.
2. Use **Find employer postings** to inspect exact references already in the source and verified employer entries in the catalog. A requisition ID narrows the lookup. The results are leads and require a fresh official check.
3. Confirm the posting link, run **Verify employer posting**, compare the employer description and mandatory requirements, then approve or reject with a review note. The worker schedules supported verified links for subsequent availability checks. Employer descriptions changed since the last recorded check require a fresh review.
4. Use `LEVER_BOARDS` and `ASHBY_BOARDS` for verified board-name-to-company mappings. Configure authorized employer-owned structured pages through server-only `JOB_POSTING_EMPLOYERS` with the employer name, HTTPS origin, approved path prefix and optional separate official company origin. The verifier requires exact-page JobPosting evidence, a direct application, a reliable publication date and an active deadline. It does not follow redirects or retrieve arbitrary publisher URLs. The sample in `.env.example` contains no credentials.

The public Lever response for Zoox's Administrative Business Partner, Product posting included the exact posting and application links and a creation timestamp. It provided no documented publication timestamp for that response. The posting remains undated for strict corroboration. The previously supported Greenhouse and SmartRecruiters paths retain their existing behavior. [Lever Postings API](https://github.com/lever/postings-api), [Ashby Job Posting API](https://developers.ashbyhq.com/docs/public-job-posting-api), [Google JobPosting structured data](https://developers.google.com/search/docs/appearance/structured-data/job-posting)

### Genuine publisher evidence

The original 424-row sample was a historical bounded survey. This follow-up found the following independent publisher listings and retrieved their matching official Ashby board records. Each underlying employer posting was still listed at verification time. None was promoted or imported as a fresh recommendation.

| Genuine publisher record | Official publication date | Result |
|---|---|---|
| Zencastr, Senior Fullstack Engineer on Jobicy | 2025-08-08 | Exact ATS reference. The publisher showed 2026-12-11, which conflicts with the employer's original date. The corroboration function returned `conflicting`. |
| Omnea, Founding Enterprise Account Executive, DACH on Arbeitnow | 2026-10-20 | Employer, title and Frankfurt location agreed. The official date was 72 days old and failed the normal 30-day limit. |
| Eli Health, Head of Product on Remotive | 2026-09-28 | Exact employer requisition found on the linked board. The official date was 93 days old and failed the normal 30-day limit. |

[Jobicy Zencastr listing](https://jobicy.com/jobs/168431-senior-fullstack-engineer-6), [official Zencastr posting](https://jobs.ashbyhq.com/zencastr/c4c91cc0-c5f9-4773-ab04-d239f9455aee), [Arbeitnow Omnea listing](https://www.arbeitnow.com/jobs/companies/omnea/founding-enterprise-account-executive-dach-frankfurt-383407), [official Omnea posting](https://jobs.ashbyhq.com/Omnea/2a64b304-b166-48c0-bf80-55b38beabf22), [Remotive Eli Health listing](https://remotive.com/remote/jobs/product/head-of-product-6052830), [official Eli Health posting](https://jobs.ashbyhq.com/eli/ac9325e1-c800-42ae-975b-e02d46d613d8)

### Local acceptance results

- **PASS** — Visible Google Chrome on `localhost:3001` with `slowMo: 300`. One targeted end-to-end test passed. A genuine OpenAI Ashby posting provided employer evidence for a disposable publisher fixture. The test exercised exact publisher lookup, requisition discovery, application link attachment, premature-approval denial, requirements review, approval, rechecks, publisher-change invalidation and rejection. Anonymous and candidate requests to protected Admin actions were denied. The candidate saw no fixture recommendation until approval, then received exactly 80%. A changed employer description returned the fixture to review and removed it from recommendations until reapproval. No application was submitted.
- **PASS** — The local migration was applied. The real Ashby check ran through the scheduled worker's local lease in the browser test. A rollback-only SQL test verified Lever and JobPosting lease claims, the stored original employer link, duplicate-claim prevention, and service-role-only execution.
- **PASS** — 162 unit tests, targeted ESLint, TypeScript and the isolated production build completed. The build generated 132 prerendered entries with no hosted credentials.
- **PASS** — 20 authenticated warm candidate requests measured an 84 ms median, 242 ms nearest-rank P95 and 255 ms maximum. This run used the scoped fixture query. No fresh-process cold benchmark was repeated in this follow-up.
- **PASS** — Disposable vacancies and accounts were removed. The retained local catalog held 21,559 indexed vacancies, 150 verified open, 21,409 pending and 432 expired. The current migration is local only.

### Outstanding

- **Technical** — Broad automatic interpretation of unstructured mandatory requirements, national postal geocoding and a persistent profile-specific recommendation cache remain open from the original Step A scope. The Admin review added here covers individual vacancies where evidence exists.
- **External** — The verified publisher pairs had old or conflicting official dates. Further live acceptance needs a genuinely fresh public pair and explicit authorization for any additional employer domain, partner API or unsupported format. No credential-gated or unavailable source was treated as connected.

**STEP A STATUS — INCOMPLETE.** The employer verification and Admin workflow have progressed. The technical and external gaps above remain open.

## Final Step A implementation from e0f46a5

- The server uses a persistent, service-only profile cache for ranked strict results. Profile, preferences, settings and query changes select a new cache key. Inventory, translation, embedding and location changes atomically invalidate old entries. The short TTL stops at applicable vacancy and scoring boundaries. Date-window searches still run against the current dataset.
- The India Post snapshot covers 19,300 PINs across all 36 states and union territories. The Job Finder can use a valid PIN as an explicit PostGIS distance origin while retaining employer, salary, city, district and eligibility filters. Approximate postal centres are labelled as distances and do not stand in for driving distances or exact workplaces.
- Ingestion extracts explicitly worded requirements, including mandatory skills, qualifications, certificates and experience ranges. The Admin action can use the existing gateway to suggest source-quoted findings from a current translation. It rejects invented quotes, unsupported durations and common mandatory/preferred substitutions. Unresolved findings stay subject to Admin review.
- A genuine same-day Grafana Labs vacancy was verified from the Jobicy feed against its official Greenhouse posting. The verifier recorded the employer's original date, requisition 27423, and official application URL. The pipeline kept the listing at the requirements review gate.
- The public Department for Education Teaching Vacancies site explicitly licenses reuse of its listings. Its live Haverstock School JobPosting was verified against its exact page and job-specific official application form. The verifier only reads the form and leaves the application action to the candidate. The application date was 18 December 2026 and the deadline was 22 January 2027 at 09:00 UTC.

[Jobicy publisher posting](https://jobicy.com/jobs/173806-commercial-account-executive-acquisition-remote-netherlands), [Grafana Labs official posting](https://job-boards.greenhouse.io/grafanalabs/jobs/6116456004), [Teaching Vacancies employer posting](https://teaching-vacancies.service.gov.uk/jobs/teaching-and-learning-assistant-6d176b44-12f1-490b-bb63-c4598df0d709), [Teaching Vacancies licensing terms](https://teaching-vacancies.service.gov.uk/pages/terms-and-conditions), [Supabase PostGIS](https://supabase.com/docs/guides/database/extensions/postgis)

### Local migration and data requirements

1. Apply `20261231134000_job_recommendation_cache.sql`, `20261231134100_job_india_postal_geography.sql`, `20261231134200_job_postal_distance_matching.sql` and `20261231134300_job_requirements_source.sql` after the earlier Step A and career-profile migrations.
2. For the isolated development server, populate the postal snapshot with `node --env-file=.env.local scripts/import-job-postal-codes.mjs`. The importer accepts only the local Supabase URL. In a future authorized rollout, load the versioned CSV into the corresponding columns through an approved database import.
3. To regenerate the snapshot from a verified India Post release, run `python3 scripts/build-india-postal-centres.py input.csv > src/data/job-geography/india-post.csv`. The checked-in snapshot contains 17,631 civilian geocoded PINs. For the rest, exact known codes can still be filtered and the UI explicitly reports unavailable radius coordinates.
4. Keep the default-empty `JOB_POSTING_EMPLOYERS` configuration limited to confirmed employer sources or licensed official recruitment services. The temporary Haverstock rule was used for local verification. Keep paid access disabled unless separately authorized.

For public Jobicy ingestion, the publisher link stays the candidate application destination under the free-source rules. The official Greenhouse posting is retained as independent review evidence and canonical identity. The publisher's expiry is a safety cutoff. When the employer does not declare an application deadline, the candidate sees **Deadline not disclosed**. [Jobicy public API terms](https://jobicy.com/jobs-rss-feed)

### Checks recorded during implementation

- Local rollback-only Supabase assertions passed profile-specific results, invalidation after job changes, rejection of a stale cache write, service-only permissions and national postal coverage.
- The bounded live-source comparison used 350 public publisher rows and seven public board lookups. It found a fresh matching Grafana Labs requisition in Jobicy, Arbeitnow and Greenhouse. The headed Admin test used the genuine Jobicy and Greenhouse records and kept the result awaiting requirements approval.
- The Teaching Vacancies verification kept the original publication date, deadline and employer identity from the exact JSON-LD page and confirmed its application form without submitting it. Visible Chrome confirmed persistence of the review gate on the isolated fixture.

### Final verification matrix

| Original section | Status | Latest evidence |
|---|---|---|
| 1. Scope | PASS | Candidate Job Finder, Admin Job Intelligence, local Supabase and port 3001 only. |
| 2. Baseline inspection | PASS | Reviewed the prior implementation, reports, provider registry and outstanding requirements from `e0f46a5`. |
| 3. Centralized processing | PASS | Provider ingestion, translation, verification, requirements interpretation, matching, review and rechecks use existing services. |
| 4. Requirements extraction | PASS | Structured provider facts take precedence. Explicit source requirements populate structured findings automatically, and AI findings require exact grounded evidence. Unresolved or ambiguous mandatory clauses remain in review. |
| 5. Freshness | PASS | Exact official publication dates and deadlines verified using live providers. Closed, expired, undated and stale cases remain excluded. An undated employer deadline is shown as undisclosed even when the publisher provides an expiry cutoff. |
| 6. Cross-platform verification | PASS | Fresh Jobicy and Arbeitnow Grafana notices matched the verified Greenhouse vacancy. The Jobicy browser flow stored official evidence while preserving its publisher attribution and application link. |
| 7. Candidate profile and preferences | PASS | Local role profiles, preference updates, account-specific cache keys and profile switching verified. |
| 8. Mandatory eligibility | PASS | Experience, unrelated roles, role-specific requirements and geographical restrictions exceeded or blocked independently of any similarity score. |
| 9. Weighted matching | PASS | Raw 80% floor, evidence coverage, hybrid retrieval, pre-pagination filtering and current profile state are preserved. |
| 10. Compatibility report | PASS | Admin and candidate paths use the same scoring and report exclusion reasons. |
| 11. Location | PASS | National India Post lookup, exact aliases and PostGIS radius fixtures verified. US-only, India-only, Europe and EU are distinct. Distance stays unknown when authoritative coordinates are absent. |
| 12. Filtering | PASS | Natural-language combinations, exact location, strict salary, experience and PIN radius filters verified. |
| 13. Ranking and pagination | PASS | Stable server ordering and result counts, duplicate prevention and profile-specific cursor behavior retained. |
| 14. Translation | PASS | The actual French worker preserved the original URL and numeric evidence, and the Admin flow derived the 36-month requirement from the current translation. Prior genuine locale results remain documented. |
| 15. Candidate job cards and actions | PASS | Existing card actions and detail handoffs verified in Step A. Step B document generation changes are independent. |
| 16. Admin settings | PASS | Persisted settings, thresholds, weights, automatic corroboration, history, restore, preview and recalculation exercised. Mandatory validity and eligibility are always enforced. |
| 17. Monitoring | PASS | Separate clickable conflict and suspicious counts, queue filters, provider status and source review work. Providers with no authorized data remain separately identified. |
| 18. Database and permissions | PASS | Local migrations and rollback-only cache and matching checks passed. Private records and RPCs remain inaccessible to ordinary candidates. |
| 19. Performance | PASS | A 20-request warm candidate run measured 73.5 ms median and 153 ms P95. An earlier 20-request run measured 51 ms median and 104 ms P95. The ten-request run had a 799 ms tail during local test activity. Hosted performance was outside this test. |
| 20. End-to-end browser QA | PASS | Five distinct headed Chrome scenarios covered the affected candidate and Admin workflow, including genuine ATS and government JobPosting verification and the real translation worker. |
| 21. Report and handover | PASS | Source evidence, test limitations, local migrations and deployment prerequisites recorded. |
| 22. Execution boundaries | PASS | Cleared the fixtures created in this pass, restored temporary employer authorization and left port 3001 running. |

### External dependencies

- Missing partner credentials, approved feeds or reuse permissions remain external for the sources listed under the provider registry audit. The pipeline continues to exclude unsupported or unverifiable vacancies. New employer domains also require a verified ownership or authorized recruitment relationship and explicit server configuration.
- The national snapshot retains 1,669 codes without verified civilian coordinates. Those codes need better source coordinates before radius searches can be offered. Browser tests verify an explicit unavailable response.
- Every new or materially changed translation still requires factual safeguards. The worker and Admin workflow are verified against genuine and controlled samples. The report does not claim semantic equivalence for every possible future text.

### Final local totals

- The full affected headed Chrome suite passed. A separate headed translation run passed after the Admin sign-in rate limit recovered. The follow-up candidate and Admin benchmark after exposing the corroboration setting measured 149.5 ms median and 206 ms P95 across 10 cached authenticated requests. Its first development request took 3.36 seconds. This is a development-process load sample, not a production cold-start benchmark.
- The retained local catalog contains 21,559 indexed vacancies, 150 verified open, 21,409 pending and 432 expired. The verified-open count is a source-status count. Strict personalized results also require freshness, eligibility and an 80% or greater raw score.
- The checks used localhost:3001 only. No publisher fixture, translation fixture or cache belonging to a disposable test profile remained. The temporary authorization rule was restored. Earlier QA material and unrelated worktree changes were preserved.
- The final snapshot passed 168 unit tests, targeted ESLint, standalone TypeScript checks, rollback-only database checks and the isolated `CI=true npm run build` with 132 prerendered entries. Five distinct headed Chrome scenarios passed, with a further successful Admin regression after the final settings and metrics fixes.

**STEP A — COMPLETE WITH EXTERNAL DEPENDENCIES.** The local implementation and the authorized live paths passed. The remaining source prerequisites and data coverage limits are documented above. Step B remains separate.

## Step D follow-up on external dependencies

The [Step D verification report](STEP_D_EMPLOYER_INTELLIGENCE.md) records two changes to the previous external dependencies. The licensed UK Department for Education Teaching Vacancies adapter passed a local genuine feed import and independent vacancy recheck. The India Post government boundary supplement resolved 1,659 civilian coordinate gaps. Ten PINs remain exact-only. Other partner-only source authorization requirements remain in effect.
