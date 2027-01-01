# Step D — Employer intelligence and company insights

Baseline `2174721` on `codex/testing`. The working implementation uses the existing strict Job Finder, authenticated candidate and administrator sessions, official vacancy verifiers, recommendation cache and central AI gateway.

## Candidate and Admin

- Candidate job cards and details link to company evidence and the originating vacancy. A registered employer can show official company information, date and source, recent hiring activity, qualified vacancies, and vacancy-specific salary, sponsorship, authorization and application information. Unknown company facts display as unavailable. The analysis sends only relevant approved profile fields to the gateway and accepts IDs of locally grounded interview prompts. The candidate sees a separate deterministic fallback if the provider fails.
- Candidate employer reports enter a private investigation queue. Candidate job reports use the established Job Reports queue. Evidence warnings call out unresolved identity, application links and payment language without labelling the employer fraudulent.
- Employer Management supports search, status filters, duplicate-name review, versioned edits, manual approval and rejection, reverification, blocking, unblocking, source URLs and investigation history. Domain and configured board keys are unique. Exact verified board accounts link existing and future postings. Unconfirmed names do not cause automatic merges.
- Blocking invalidates the recommendation cache and excludes associated employer jobs and known canonical mirrors before eligibility, counts and pagination. Existing vacancies and applications are retained. Employer details and candidate analysis are outside the ordinary Job Board response.

## Local migrations and sources

1. `20261231135000_employer_intelligence.sql` adds the private employer, history, report and cache tables, linking indexes, review functions and blocked-employer filters. Apply it before deploying Step D.
2. `20261231135100_teaching_vacancies_rechecks.sql` extends the existing official recheck worker. Enable the additive DfE adapter with `TEACHING_VACANCIES_ENABLED=true`. New rows enter pending verification until the independent DfE detail endpoint confirms the school, vacancy URL, publication date and open deadline. Numeric salary and sponsorship are never inferred from ambiguous free text.
3. Import the updated [postal snapshot](../src/data/job-geography/README.md) after the existing postal migrations. The local database received only a blank-coordinate backfill. The scheduled employer check runs from the authorized sync tick and only fetches configured employer HTTPS origins. Set `JOB_EMPLOYER_ORIGINS` for each approved origin.
4. Employer Organization fields use the [Schema.org Organization vocabulary](https://schema.org/Organization). The DfE adapter uses the [public listing API](https://teaching-vacancies.service.gov.uk/api/v1/jobs.json) and documents the [Open Government Licence v3](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). No source code from either provider was copied.

## Previous dependencies

- The India Post government boundary release supplied valid, in-polygon approximate centres for **1,659 of the 1,669** previously blank coordinates. Local Supabase now has **19,290 geocoded PINs and 10 exact-only PINs** out of 19,300. The remainder comprises three military codes and seven unsupported civilian codes. Existing coordinates were preserved.
- DfE Teaching Vacancies is an additional authorized public source. The local live feed returned 100 usable records in its probe, the bounded sync imported 200, and the government detail endpoint independently verified the [live Ecclesall Primary School vacancy](https://teaching-vacancies.service.gov.uk/jobs/admin-and-clerical-level-1). Those local import checks were disposable. The [USAJOBS search API](https://developer.usajobs.gov/api-reference/get-api-search) still requires registered credentials. Existing partner-only adapters retain their authorization gates.
- A live check verified [GitLab Organization evidence](https://about.gitlab.com/) from official markup. Automatic records for other employers still require a permitted origin and unambiguous publisher or board evidence. Unsupported fields remain unavailable.

## Verification

| Check | Status | Evidence |
|---|---|---|
| Step C warm latency and eligibility | PASS | Verified in commit `2174721`. Six warm runs returned 40–429 ms P95. Step D retains the existing 80% threshold and strict eligibility query. |
| Genuine employer record and vacancy association | PASS | Local API review used a retained Stripe vacancy and Stripe’s official newsroom and careers evidence. Duplicate registration returned 409. Candidate access to Admin returned 401. Manual approval, association, verification history, blocking and unblocking persisted. Blocking hid the application link and retained the underlying vacancy. Temporary records and the disposable account were removed. |
| Job Finder warm latency | PASS | Previous local Step D runs of 50 requests per workload measured median / P95 / max of 35.5 / 52 / 95 ms for recommendations, 34 / 51 / 64 ms for keyword and salary, and 68 / 102 / 148 ms for rolling dates and radius. Employer detail P95 was 70, 52, and 111 ms in those three sessions. |
| AI evidence and unavailable fields | PASS | Targeted unit tests cover confirmed overlap, transferability, unavailable facts, provider errors, invented prompt IDs and domain warning logic. The company page separates company facts, profile analysis and interview prompts. |
| Prior local browser regression | PASS | The previous Step D headed run passed three job-search, compatibility and employer workflows. The live-provider run verified GitLab and the DfE import. These results predate the built-in browser requirement and the final manual association change. |
| Built-in browser access gate | PASS | Navigating to Employer Management as a guest redirected to the local Administrator Sign In page. Screenshot captured in the test session. The only captured console error was a Chromium extension fetch, outside CareerSphere. |
| Authenticated built-in browser workflows | NOT VERIFIED | The isolated Codex tab requires sign-in. Candidate company rendering, live AI output, report submission and Admin actions still require visible retesting in this browser. No alternate browser was used for this pass. |

The authenticated API review did not submit a report or application or send an email. Authentic employer facts were taken from [Stripe’s newsroom](https://stripe.com/newsroom/information) and [official careers page](https://stripe.com/careers). See [testing rules](TESTING_RULES.md).

The final code passed 69 affected unit tests, targeted ESLint, TypeScript, and an isolated production build that generated 138 static pages.
