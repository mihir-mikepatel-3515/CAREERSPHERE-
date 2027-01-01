# Step C — Advanced job search, filtering and ranking

Baseline `81c8e1d` on `codex/testing`. Step A and Step B reports, the Find Job audit and the handover define the existing behavior carried into this change.

## Implementation

- The strict PostgreSQL search uses the verified corpus and current translations. Relevance tiers prioritize exact titles, title phrases and employers, followed by approved equivalents, full-text term matches, bounded spelling tolerance and existing local semantic similarity. Eligibility, freshness and the raw 80% floor still apply before category ranking, totals or pagination. Canonical vacancies prefer the strongest eligible verification evidence. Among sources with equally strong evidence, the active sort determines the representative.
- Nearest Location uses an approved profile city or PIN, with explicit preferred-distance, exact postal filtering and the existing instance-local GPS search. Verified industry, category, sponsorship and work authorization compose with established filters. Undisclosed employer data does not satisfy an explicit requirement.
- Candidate suggestions use the local search taxonomy and the current recommendation list. Searches retain the existing debounce and use private POST requests. The new shortcuts save typed filters in the owner-scoped saved-search table and retain up to 12 deliberately submitted searches. Candidate saved searches are reopening shortcuts. Existing public catalog email alerts keep their workflow.
- Admin controls for spelling tolerance, equivalent titles, available categories and sponsorship filters use revisioned existing settings and invalidate the candidate cache key. Ranking weights, provider controls, matching previews and recalculation remain in Job Management. The preview shows its measured processing duration.

[PostgreSQL trigram matching](https://www.postgresql.org/docs/current/pgtrgm.html)

## Local rollout

Apply `20261231134500_job_search_ranking.sql`, followed by `20261231134600_candidate_search_persistence.sql`, after the existing Step A and B migrations. Candidate saved filters never persist GPS coordinates. Search history is private to the authenticated owner and can be cleared. Step D and hosted services are outside this change.

## Regression fixes

- The typographical search must tolerate a one-letter omission while requiring evidence for each significant query term. The regressions exercise both a real omission and an unrelated query that returns zero results.
- Deduplicating before scoring could hide a verified eligible record behind an ineligible mirror. Choosing solely by score could instead let a weaker mirror displace an official record. The implementation selects the best-evidenced record among the filtered, eligible variants, then applies stable ordering and pagination.
- A strict industry filter uses verified industry data. A job category cannot substitute for an undisclosed or different industry.

## Local verification

- PASS. The Step C Google Chrome workflow used localhost:3001 and local Supabase with two disposable candidates and an authorized Admin. It checked equivalent titles, typo tolerance, full-description keywords, strict combined filters, exact PIN and distance, deterministic sorting, a genuine empty result, canonical deduplication, and the 80% boundary. Pending, stale, expired and ineligible records stayed hidden.
- PASS. The candidate saved a real search, reopened its filters, used recent search history, and rendered the correct matching card at desktop and 390 px. The test verified the employer application and resume handoff destinations. A different account saw neither saved searches nor history.
- PASS. The Admin saved and reloaded search configuration in Chrome. Candidate results changed when typo tolerance and sponsorship filters changed, and cache reuse did not preserve a vacancy after it expired. A candidate request to Admin was denied. Database grants confirmed guest history writes and direct member calls to the internal search function are denied. Search history has RLS enabled.
- PASS. The staged snapshot passed 173 unit tests and targeted ESLint. Local Supabase reported zero Step C accounts and zero Step C vacancies after cleanup.

The local Step C scenario measured 668 ms on its first authenticated request. Ten cached requests had a 61 ms median and a 1,659 ms P95 and maximum. Server-Timing placed the outlier in concurrent profile and settings reads, at 1,359 ms and 1,386 ms respectively. The search cache was a hit. The separate Step A/B regression query measured 941 ms on its first request and 84.5 ms median, 116 ms P95 and maximum over ten warm requests. The local development server did not consistently meet the 500 ms P95 target across workloads.

- PASS. Both headed Chrome scenarios passed with a 300 ms Playwright delay. The focused Step A/B regression exercised compatibility, approved profile updates, pagination, saving and removing jobs, application tracking, resume handoff, Admin preview and authorization. The disposable preview audit record was also removed. The unrelated semantic indexing batch was outside this run.
- PASS. TypeScript and the isolated production build completed successfully with 134 static pages generated. The build used no hosted Supabase configuration.
- PARTIAL. Local latency remains variable as measured above. The browser run used controlled local vacancies to verify Step C behavior and did not extend or reverify external job providers.


## API performance follow-up from `1ed874e`

The old path made separate profile and settings requests on every search, including cache hits, then waited on a separate cache lookup. Postal-radius searches added a coordinate lookup. The earlier 1,659 ms outlier spent 1,359 ms and 1,386 ms in the parallel profile and settings HTTP calls. The controlled baseline reproduced that pattern on a 552 ms request, with 371 ms for profile and 362 ms for settings. Local PostgreSQL cumulative statistics reported 6.15 ms mean for the old profile query, 0.38 ms for settings and 2.19 ms for the cache lookup. The slower HTTP timings included time outside SQL execution.

The Job Board now reads the active approved profile, settings, coordinates and revision-checked cache in one server-only database snapshot. It scopes the query to the verified session's user ID and retains the original ownership and active-profile requirements. A new cache key binds the profile, approved data and preferences, settings revision, query, model and postal coordinates. The key format changes once at rollout. Result expiry, invalidation triggers, cursor calculation, sorting, filters and raw 80% eligibility are unchanged. The Proxy delegates auth for this route to the existing handler so the session is checked once and the handler can write refreshed cookies. Rate limiting still runs before the database snapshot.

The existing primary keys cover profile, settings, postal and cache lookups. In the final controlled benchmark, the combined context and cache read measured 29–48 ms P95. In the uncached postal/date workload, discovery measured 187 ms P95, scoring 5 ms, and ranking and serialization did not contribute materially. Rolling date filters still bypass result caching. These measurements did not warrant changing the search query or adding an index for the warm-path fix.

### Local benchmark

Run `node --env-file=.env.local scripts/benchmark-job-board.mjs`. The benchmark uses three independent disposable profiles on localhost:3001, two warm-up requests per profile and 50 measured sequential HTTP requests per workload. Identical filters and deterministic fixture ordering were used before and after. All result signatures matched, covering counts, ordered titles and scores. Both cached workloads recorded 50 hits per run. The rolling-date workload recorded zero hits.

| Workload | Before median / P95 / max | After median / P95 / max | First request before → after |
|---|---:|---:|---:|
| Verified recommendations, best match | 53 / 119 / 317 ms | 53 / 181 / 362 ms | 737 → 1,663 ms |
| Keyword, Surat, salary and hybrid | 50 / 125 / 552 ms | 31 / 101 / 111 ms | 242 → 1,501 ms |
| Natural-language query, rolling dates, postal radius and nearest sort | 70 / 116 / 134 ms | 132.5 / 429 / 698 ms | 139 → 189 ms |

A second independent set of 50 measured requests per workload returned median / P95 / maximum of 32.5 / 59 / 153 ms, 30 / 40 / 47 ms and 52 / 68 / 315 ms in the same order. Result signatures matched again. All six final runs met the 500 ms warm P95 target. An earlier exploratory baseline reached 806 ms P95. Intermediate builds and browser runs produced higher latencies when executed together on the same machine, so the final benchmark ran separately. The final cold samples include a restarted development server. The changes remove avoidable work from the request path, while end-to-end latency remains sensitive to host and database load.

Verification passed in both affected headed Chrome scenarios, 14 targeted unit tests, ESLint, TypeScript and the isolated production build (134 pages). Chrome verified that the route refreshed a disposable candidate session, ignored caller-supplied identity and preserved private results, the score threshold and cache invalidation. Local grants confirmed guests and members cannot call the context RPC directly. Disposable fixtures were removed.

Apply `20261231134700_job_search_context.sql` before deploying the corresponding application code on an approved target. To roll back, restore the prior application revision first, then drop `public.job_search_context(uuid,text,text)`.
