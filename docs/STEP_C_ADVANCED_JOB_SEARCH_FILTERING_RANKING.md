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
