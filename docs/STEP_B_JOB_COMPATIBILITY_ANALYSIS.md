# Step B — Intelligent Job Compatibility Analysis

Baseline: `0d5771d` on `codex/testing`. The Step A report and handover were reviewed. No standalone A–K roadmap was present in the worktree, Git history search, or supplied attachment search, so the current explicit Step B scope governs this implementation.

## Implementation

- The Job Finder retains the deterministic weighted score, evidence coverage and raw 80% floor. Recognized technical aliases are equivalent, while related technologies are advisory. Preferred career titles no longer substitute for approved role experience. Mandatory checks still apply before ranking, including documented language proficiency where the employer states it and an explicit review flag.
- The report shows category percentages and weight contribution, matched and missing mandatory or preferred requirements, relevant work months, related responsibilities, role context, education, certification, training, leadership, industry and language evidence when supported by the saved profile and recorded employer facts. Unknown fields yield no qualification credit.
- Candidate reports are evaluated server-side against the currently selected approved profile and current job eligibility. Job cards keep their existing actions. Report gaps link to the corresponding Master Profile section. Profile changes invalidate the result key and the report refreshes against the active profile.
- Optional AI uses the existing gateway to select from pairs of already recorded profile skills and vacancy requirements. The response contains only validated pair identifiers. AI does not change eligibility, ranking or profile records. Timeouts, failed providers and invalid output leave deterministic suggestions available.
- Admin previews retain the existing authorized-profile allowlist, show the same scoring and evidence, and record the actor, vacancy and preview profile IDs in the existing restricted operations log. Apply `20261231134400_job_compatibility_preview_profile.sql` for the service-only preview snapshot.
- Native supported providers use their saved original description. Corroborated publisher records use the official description retained with corroboration evidence. Earlier corroboration records without a retained description still compare reviewed structured requirements.

Supabase permissions follow the existing service-only operations log and authenticated profile selection. [Supabase API access control](https://supabase.com/docs/guides/api/securing-your-api)

## Verification

| Area | Result |
| --- | --- |
| Candidate and Admin flow | PASS in visible Google Chrome on localhost:3001. A fully matching candidate received 100%, a partial profile received exactly 80%, and saving Vue in Master Profile raised the same job to 90%. A second authenticated candidate with no approved matching profile received 404. Direct profile-ID injection was rejected. |
| Mandatory eligibility | PASS. The browser excluded a missing credential, and the Admin report showed an experience failure. Unit cases covered 77.5% exclusion, alias matching, missing approved evidence, an unresolved requirements review, insufficient fluency, and a formal CEFR requirement. |
| Transferable evidence | PASS. The browser opened suggestions for a genuine saved-profile skill pair. Unit tests verified accepted supported IDs, deterministic fallback on provider failure, and rejection of invented or out-of-range suggestions. |
| Profile refresh and navigation | PASS. The technical-skills link landed on the actual Master Profile editor step, persisted a change through the real editor, and immediately produced a changed server report. The cache key remains scoped to approved profile content. |
| Admin audit and data isolation | PASS. The preview produced a local operations-log row. A rollback-only Supabase test proved that the approved active mirror is preferred only while its career profile is active, and that candidates and guests cannot execute the preview snapshot RPC or directly read the audit table. |
| Existing affected Job Finder behavior | PASS. Visible Chrome verified recommendation ordering, score boundaries, profile switching, Save Job, remove, application link, tracking dialog, and the existing Make CV destination. The unchanged Admin background embedding control was outside the focused rerun. |
| Performance | PASS locally. Ten authenticated warm Job Board requests had an 82 ms median and 141 ms P95. The initial development request took 1.16 seconds. Earlier samples taken during builds had higher tails. |
| Local cleanup | PASS. Both disposable preview audit rows were removed, and no Step B accounts or fixture vacancies remained. Port 3001 returned HTTP 200. |

Formal CEFR criteria require recorded CEFR evidence. General self-reported labels and possible skill transfers leave stricter criteria unresolved. The report uses source text that is available in the retained verified record. An older publisher corroboration may only have structured evidence until its next authorized recheck records the description.

The new service-only migration was applied locally. No hosted Supabase changes were made. Step C remains separate.

The isolated production build passed with 133 prerendered entries. All 171 unit tests, targeted ESLint and TypeScript checks passed. The Step B compatibility scope supplied for this execution is verified locally. Runtime provider suggestions remain advisory and may fall back to matching rules.
