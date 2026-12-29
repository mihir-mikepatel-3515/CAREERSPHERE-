# CareerSphere · local verification · 28 December 2026

**Partial release candidate.** No production or hosted database changes. No deployment, paid inference or paid services. The verified backup at `/Users/mihirpatel/CareerSphere_Backups/royal-20261228-220057` contains the project archive, staged patch and Git bundle. Keep it private because it contains local configuration.

Work took place in `/Users/mihirpatel/.codex/worktrees/testing/careersphere-codex` on `codex/testing`. Visible Google Chrome used localhost:3000 and disposable loopback Supabase. The manual server started on localhost:3001 with its own .next-manual cache and was left alone. No migration, data reset or removal of existing records. Synthetic test accounts and records may remain locally. The 199 pre-staged paths overlap the implementation. The original index is preserved.

## Route coverage

PASS in UI means the page rendered without a detected error screen. Theme and responsive checks sample 1440 and 768 light plus 390 dark with a document width check. They do not certify every breakpoint, contrast ratio or internal scroll panel. PARTIAL in functionality means only a subset of actions ran. BLOCKED means a route-specific fixture or successful browser check was missing. Redirects were checked at the destination only. The route sweep preceded some final changes. See [route measurements](routes.json), [detail checks](details.json), [source inventory](checklist.md) and [uncaught exceptions](exceptions.json).

| Route | UI | Light/Dark | Responsive | Functionality | Result |
|---|---|---|---|---|---|
| / | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /about | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS |
| /admin/categories | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/content | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/dashboard | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/jobs | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/jobs/[jobId]/edit | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED |
| /admin/jobs/new | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/jobs/reports | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/jobs/sync | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/login | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/operations | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/settings | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/users | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /admin/users/[userId] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /candidate/ai-chat | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/applications | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/applications/[applicationId] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /candidate/ats | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/career-development | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS |
| /candidate/cover-letters | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/cv | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/dashboard | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/documents | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/interview | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/jobs | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/jobs/[jobId] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /candidate/jobs/[jobId]/apply | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /candidate/jobs/preferences | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/notifications | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS |
| /candidate/portfolio | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/profile | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/resume | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/saved-jobs | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/saved-searches | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /candidate/settings | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /contact | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /cover-letter-examples | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /document-print | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /faq | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /forgot-password | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /help | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /jobs | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /jobs/[jobId] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /login | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /p/[slug] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /portfolio/[slug] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /privacy | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /register | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /reset-password | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /resources | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /resume-examples | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /resume-examples/[slug] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /resume/[slug] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /signin | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /signup | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /templates | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /templates/[templateId] | PASS | PARTIAL | PARTIAL | PARTIAL | PARTIAL |
| /terms | PASS | PASS | PASS | PARTIAL | PARTIAL |
| /verify-email | PASS | PASS | PASS | PARTIAL | PARTIAL |

## Interface and workflow

- Retained the six-section homepage and branded workflow. Improved heading associations, guest registration CTA, mobile fit, anchor destinations and theme styles.
- Added reusable status, skeleton and progress treatments and a member resource footer outside document editors. Retained the internally scrolling desktop shell. Tour startup waits for setup and keeps the input available. Improved keyboard editing and modal feedback.
- Restored returning-member state, approval validation and unchecked-item retention. Embedded chat uses the editor's own review area. Shared concurrent member reads are scoped to a member ID. Text edits have a comparison and explicit apply or undo. Portfolio, cover letter and profile fields use the same editing control.
- Recommended job search excludes below-threshold alternatives and skips profile reads for unrelated sorting. Matching still uses a bounded pool. Full inventory pagination, completeness of Gujarat feeds and external application autofill were not verified.

## Performance

One [development sample](speed.json) from cold visible Chrome while other local checks ran. No comparable baseline was available. This is not a production field measurement.

|Metric|Before|After|Improvement|
|---|---|---|---|
|LCP|Unavailable|4396 ms|Unknown|
|CLS|Unavailable|0|Unknown|
|Longest sampled event interaction, not INP|Unavailable|64 ms|Unknown|
|Landing JavaScript transfer|Unavailable|1,756,727 bytes|Unknown|
|Local Ollama diagnostic including HTTP|Unavailable|214 ms on first successful recheck|Unknown|
|Duplicate requests|Unavailable|One profile write after two approval clicks. No landing API samples.|Unknown|

## Live provider evidence

[Initial diagnostics](providers.json) and [subsequent calls](recheck.json). Counts describe model discovery only. Eligibility depends on server policy, compatible models, availability and request limits. No key values are recorded.

| Provider | Exact Env Var | Key Status | Models Loaded | Inference Result | Routing Eligible |
|---|---|---|---|---|---|
|Ollama|OLLAMA_BASE_URL (MISSING, default loopback)|NOT REQUIRED|1 after startup|HTTP 200 qwen2.5:0.5b after initial 503|Local when enabled|
|Templates and Rules|None|NOT REQUIRED|1|Rules ready, deterministic|When fallback allowed|
|OpenAI|OPENAI_API_KEY|SET|95|SKIPPED — PAID BLOCKED|No|
|Anthropic|ANTHROPIC_API_KEY|SET|15|SKIPPED — PAID BLOCKED|No|
|Gemini|GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY|SET / MISSING|75|SKIPPED — PAID BLOCKED|Free tier unverified|
|Groq|GROQ_API_KEY|SET|11|SKIPPED — PAID BLOCKED|Free tier unverified|
|Mistral|MISTRAL_API_KEY|SET|55|SKIPPED — PAID BLOCKED|No|
|DeepSeek|DEEPSEEK_API_KEY|SET|2|SKIPPED — PAID BLOCKED|No|
|xAI|XAI_API_KEY|SET|HTTP 400 unsupported_model|SKIPPED — PAID BLOCKED|No|
|OpenRouter|OPENROUTER_API_KEY|SET|456|Free route returned empty output, later succeeded, then HTTP 429 on retest. Latest result below.|Explicit free models only|

The optional Gemini alias is unnecessary with the primary key set. For mixed-tier accounts, confirm billing is disabled before adding verified IDs to CAREERSPHERE_VERIFIED_FREE_ACCOUNTS. For xAI, verify model-list permissions and the configured endpoint before retrying discovery. For 429 responses wait for the limit window. Leave paid models disabled. No billing changes needed.

## Text editing and diagnostics

| Feature/Endpoint | Sample Tested | Provider/Model Used | Result | Issues Fixed |
|---|---|---|---|---|
| ollama | connection | ollama / qwen2.5:0.5b | HTTP 200 models_loaded | Current diagnostic status |
| ollama | inference | ollama / qwen2.5:0.5b | HTTP 200 inference_verified | Current diagnostic status |
| openrouter | connection | openrouter / openrouter/free | HTTP 200 models_loaded | Current diagnostic status |
| openrouter | inference | openrouter / — | HTTP 502 empty_response | Current diagnostic status |
| summary | i make web applications and fix bugs | rules / templates | HTTP 200  | Safer validated fallback |
| experience | i help test software with my team | rules / templates | HTTP 200  | Safer validated fallback |
| experience | - check release notes / - test web forms | rules / templates | HTTP 200  | Safer validated fallback |
| portfolio biography | i build websites and work with React | rules / templates | HTTP 200  | Safer validated fallback |
| cover letter | i want to apply for this role because i enjoy writing software | rules / templates | HTTP 200  | Safer validated fallback |

The five writing samples used /api/resume/assist. Rules output is deterministic and is not proof of successful generative editing. Guards reject structured text, new numbers and unsupported capitalized acronyms. Semantic fidelity still requires human review.

## Browser and export checks

- Fresh AI entry passed extraction, editable review, keyboard input, double-click protection and persisted company and institution checks. The authentication flow used a local demo OTP. Further registration attempts reached HTTP 429. Subsequent checks used isolated local fixtures and normal sign-in.
- [Upload and returning-member checks](workflows.json) passed real PDF parsing, approval, duplicate upload, manual entry, sign-out and sign-in, saved job persistence and rejection of a cross-member write. [Access checks](authorization.json) returned 401 to guests and members and 200 to an administrator on the protected endpoint. No destructive admin operations were tested.
- [Resume](royal-resume.pdf), [CV](royal-cv.pdf), [cover letter](royal-letter.pdf) and [portfolio](royal-portfolio.html) were downloaded. The PDFs opened and rendered as one, three and one A4 pages respectively. The rendered pages were inspected for clipping and blank pages. The HTML opened and the local published portfolio was checked signed out. No physical print was sent. See [export checks](exports.json).
- Screenshots in this directory include home, login, dashboard, review, PDF review, manual profile, resume, CV, letter, portfolio, jobs, templates and admin. Width suffix 390 is dark mobile and 1440 is light desktop. These are checkpoints, not a complete matched before/after series.


## Build, integration and remaining checks

|Check|Result|
|---|---|
|npm run build|PASS. Next.js webpack production compilation, TypeScript phase and 123 generated pages. Site-copy lookup fell back to built-in text during static generation. No production server was launched.|
|npm run lint|PASS. 0 errors, 8 existing no-img-element warnings in PortfolioPreview.js.|
|npm test|PASS. 63 passed, zero skipped. Includes cost guarding, unsafe output and multiline text regression tests.|
|Playwright headed suite|PARTIAL. 14 of 15 passed. Embedded profile update failed at the expected proposal. The inline fix was followed by a timeout, then HTTP 429 from the 10/hour extraction limit. The complete suite has not passed in one run.|
|Builder follow-up|PASS for both manual-fixture builders through template change, live edit, save, reload, full-screen preview, Escape, backdrop and actual PDF download. A 5-second applications heading check timed out. The isolated navigation retry passed with a 30-second allowance. This fixture did not test the embedded AI change.|
|Document library|A burst of four concurrent calls per jobs endpoint was observed before sharing in-flight reads. A fresh Chrome visit issued one saved-job and one application request. Single development samples only.|
|Gujarat listing|One HTTP 503 due to a database statement timeout under concurrent load. Identical newest query later returned HTTP 200 with 20 results. No guarantee of sustained load performance.|
|Local security|Synthetic ownership and admin checks passed. A literal-value scan of 211 compiled client and QA text files found no configured private API keys. This is a limited scan. No hosted checks ran.|

The first extraction test and subsequent document checks used separate disposable accounts. Keep authentication limits enabled. Retry the integrated test after the hourly window with the same local development services. No user action or paid subscription is required for that retry. The signed-out /resume/[slug] check covered the missing-link state only. Legacy resume sharing depends on the creator's browser. The public portfolio uses a different publishing flow.

The external free inference route returned HTTP 502 empty_response in the final test. Keep Ollama running locally and retry the free route later. Rules returned five usable edits including cover letter after the earlier HTTP 422. Lowercase pronouns observed in that sample were then corrected and covered by a unit test. Fallback is not equivalent to an LLM quality check.

The full component inventory is not a certification of every handler. Remaining gaps include exhaustive admin mutation and permission tests, all template variants, cross-browser printing, complete keyboard and screen reader coverage, full matched screenshots, and repeated production performance measurements. No live external job applications were sent. See [changed source and test files](changes.txt).

### Screenshot index

|Area|Evidence|
|---|---|
|Home|[Desktop checkpoint](home-1440.png) · [mobile dark](home-390.png) · [follow-up](landing-after.png)|
|Sign in|[Desktop](login-1440.png) · [mobile](login-390.png)|
|Dashboard and composer|[Ready](dashboard-ready.png) · [mobile](candidate-dashboard-390.png)|
|Review|[Text](review.png) · [Upload](pdf-review.png)|
|Profile and documents|[Profile](manual.png) · [Library](documents.png)|
|Editors|[Resume](resume.png) · [CV](cv.png) · [Letter](letter.png) · [Portfolio](portfolio.png) · [Published](live.png)|
|Jobs|[Desktop](candidate-jobs-1440.png) · [mobile](candidate-jobs-390.png)|
|Admin|[Desktop](admin-dashboard-1440.png) · [mobile](admin-dashboard-390.png) · [AI settings](ai-settings.png)|


The synthetic manual job application was created locally with HTTP 201 and its detail page rendered the correct title. The admin edit screen needs a CareerSphere-owned listing. No hidden internal listing was available in the check. No fake listing was inserted into the job board. This check requires a suitable isolated internal record before verifying the edit form.

## Local checkpoint

The local-only Git ref `refs/careersphere/royal-20261228-220057` holds a source and test checkpoint on top of a snapshot of the pre-existing staged tree. It does not move the active branch, change the index, or include private browser artifacts. Use `git show --stat refs/careersphere/royal-20261228-220057` to inspect the task delta. This report and QA artifacts remain local. The branch must include the reviewed work before a later authorized merge with `git merge codex/testing`. No push, merge or deployment has occurred.
