# CareerSphere complete QA audit

Baseline `2406f99` on `codex/testing`. The audit uses a production-mode build on [localhost:3001](http://localhost:3001/), the isolated `careersphere` Colima Supabase stack, local Mailpit and fresh Playwright contexts. The original worktree and port 3000 are excluded. The attached audit-first instructions reserve application changes for a later approval.

## Environment and starting checkpoint

- The local stack was stopped at entry. The existing Colima profile and its Supabase containers were started without resetting volumes. Profile Storage was private before testing. The profile-photo and profile-revision migrations were present. The unrelated job scheduling migration `20261230154000` was absent on the local target and was not applied.
- The source configuration enables email auto-confirm locally. The running Auth container was already configured for actual confirmation, with a 35-second token lifetime and five-second resend cooldown left from the prior audit. The journey used that running local configuration. Restore the container to the checked-in email settings after remaining Auth checks.
- The app process overrides demo OTP and demo authentication to `false`. External AI credentials were disabled in the main audit process. A second, bounded synthetic benchmark enabled only the free-only OpenRouter route. Gemini and Groq remained disabled.
- Repository inventory found 62 `page` route files and 67 `route` handlers. Dynamic page URLs require legitimate records. Metadata endpoints and the not-found boundary are counted separately from these files.
- Unit tests passed 131/131. Clean `CI=true npm run build` and TypeScript passed. ESLint reported zero errors and three preexisting `no-img-element` warnings for portfolio images.
- The new one-account Chrome journey passed actual Mailpit confirmation, Sign In, Master Profile and private photo save, 25% profile completion in Dashboard and Admin, feature unlock, resume creation, a 46,318-byte binary PDF, logout via the account menu, sign-in and authenticated recovery after clearing localStorage. Resume rename, cancel deletion, confirmed deletion and Dashboard empty state also passed. The account was deleted after the run.
- Audit runners and redacted route evidence are under the ignored `.env.audit/master/` directory. Build, Playwright and lint logs are in `/tmp/cs-master-*.log`. Reports and screenshots must omit credentials and live private records.

## Recorded requirements

| Requirement | Evidence | Status |
|---|---|---|
| Feature access threshold | The attached brief mentions 50%. The approved handover and current site use 20%, and the 25% fixture unlocked. Section increments make 19% and 21% unattainable. No weights or settings changed. | WARN |
| Profile photograph maximum | The client enforces a 5 MiB source-file limit and compresses qualifying uploads into the server’s 2 MiB stored-object limit. Larger-image processing was inspected in source but was not independently exercised in this audit. | WARN |
| Theme and motion references | [GitHub animated portfolio topic](https://github.com/topics/animated-portfolio) is a discovery index with per-repository licenses. [Routeveil](https://github.com/milkevich/routeveil) is MIT-licensed and targets React Router. No dependency or source was adopted. | PASS |
| Storage access model | The active local bucket is private. The owner endpoint returned 200 with `private, no-store`, the guest received 401, a second candidate received 404, and the direct public Storage URL failed. [Supabase Storage access model](https://supabase.com/docs/guides/storage/buckets/fundamentals) | PASS |

## Initial dependency finding

`npm audit --json` returned 10 advisory-bearing packages, including three high and seven moderate. The direct packages reported are `@huggingface/transformers` and `@sentry/nextjs`. Review the dependency paths, affected execution environments and tested upgrade candidates before making package changes. Advisory counts alone establish dependency exposure in the lockfile, not successful exploitation.

## Live results and readiness

The Browser sweep completed 295 authenticated or guest page visits across the four engines and two Chrome themes. After checking the source, six initially flagged visits were confirmed intentional redirects from `/candidate/ats` to the Resume Builder and from `/resume-examples` to the gallery. Those redirects are recorded as successful routing cases. Follow-up checks reached the three remaining page patterns, so all 62 page patterns were visited in at least one browser. The positive local-share case for `/resume/[slug]` remains unverified. Its missing- or different-browser state was exercised. The 67 API handlers were inventoried. Their evidence and untested surfaces are listed below.

- Browser versions were Chrome 159.0.8154.113, Edge 159.0.4402.72, Firefox 162.0 and Playwright WebKit 27.2. These are isolated browsers. Native Safari and physical mobile devices were outside this run.
- The sweep recorded 1,416 viewport samples and found zero document-level horizontal overflow above 1 px, zero completed broken image loads, zero failed local network requests and zero unexpected local HTTP errors. It sampled nine widths in Chrome light and dark, and 390 and 1440 px in the other engines. Overlays, popup clipping and all responsive action states remain partially covered.
- Twelve public Firefox visits logged an eval-related CSP error in the multi-browser sweep. An isolated Firefox retest of eight representative routes with reduced motion did not reproduce it. The exact source remains unconfirmed. The production CSP was preserved.
- Chrome light navigation timing is local and was collected while other engines were active. Median DOMContentLoaded was 166 ms public (24 visits), 158 ms candidate (22), and 591 ms Admin (13). Maximums were 806, 1,210 and 2,188 ms respectively. These are single samples per page without a cold-cache policy. Production Core Web Vitals and memory profiling remain blocked by the scope and evidence of this run.
- Regression suite ran 33 Playwright cases in 3 minutes. 28 passed, zero failed, and five were skipped. Three opt-in document/review tests require demo signup. Two optional cases required explicitly configured Playwright credentials. Separate real-session tests covered document flows, application persistence, and role boundaries. The suite includes simulated contact error coverage, which is separate from real contact persistence.
- `npm test` passed 131/131, ESLint exited 0 with three portfolio image warnings, `npx tsc --noEmit --incremental false` exited 0, and the clean production build exited 0 with 129 generated routes. `npm audit` exited nonzero for the reported advisories.

| ID | Acceptance check | Status | Evidence |
|---|---|---|---|
| A01 | Route reachability in Chromium-family browsers and the tested Firefox/WebKit sweep | PASS | 62/62 page patterns visited. The local-share route was tested in its missing state. |
| A02 | Viewport overflow and theme inheritance | PASS | 1,416 samples across four engines and both Chrome themes. |
| A03 | Unit, lint, TypeScript and production build | PASS | All commands exited 0. |
| A04 | Standard browser regression cases | PASS | 28/28 enabled. Five explicitly skipped. |
| A05 | One-account registration-to-document journey | PASS | Real Mailpit, 25% persisted, valid PDF, sign-out and recover. |
| A06 | Password recovery and token lifecycle | PASS | Separate browser recovered account. Expired and reused links rejected. New password accepted, previous password and previous refresh token rejected. |
| A07 | Confirmation expiry, resend and independent browser | PASS | 202 registration, immediate resend 400, expired/invalid/reused rejected, fresh mail confirmed. |
| A08 | Contact form and Admin ticket lifecycle | PASS | Real form 201, persisted message, Admin private note and resolved state, invalid input 400, observed 429 limit and cleanup. |
| A09 | Admin content draft access and stale save | PASS | Draft did not reach guest content. Repeating a write against the original revision returned 409. |
| A10 | Anonymous, candidate and Admin operation boundaries tested | PASS | Guest/candidate denied across tested Admin endpoints, private pages gated, cross-candidate data write rejected. |
| A11 | Private photo owner and unrelated-user retrieval | PASS | Owner 200 private/no-store, guest 401, second candidate 404, public bucket URL failed closed. |
| A12 | Saved-job application update, counts and persistence | PASS | UI create, Interview status update, refresh, remove and counts matched local rows. |
| A13 | Offline profile replay and stale profile protection | PASS | Offline change replayed. Separate context received conflict and retained stale draft locally without overwriting the newer row. |
| A14 | Resume, cover letter and portfolio records | PASS | Real create/edit/delete, Dashboard Saved/Ready/Draft states, and name propagation into the resume and portfolio. |
| A15 | Portfolio public visibility | PASS | Local publication read anonymously, no private photo reference in snapshot, and unpublish returned guest 404. |
| A16 | Profile extraction and manual approval with rules | PASS | Invalid PDF 400, genuine TXT processing 200, four proposals, state approval persisted. |
| A17 | Print and document binary format | PASS | 48 parsed template print outputs, three private document PDFs, actual resume DOCX and actual application DOCX parsed. |
| A18 | Application export preserves the persisted job title and employer | FIXED | Chrome downloaded and independently parsed both formats after the snapshot-mapping fix. See the remediation verification below. |
| A19 | Public semantic accessibility and browser warning sweep | WARN | Initial Firefox CSP warning not repeated in isolated retest. Keyboard and heading checks did not cover every control or assistive technology. |
| A20 | Dependency advisories | WARN | All three high findings cleared after the Transformers.js upgrade. Seven moderate findings remain outside P0/P1. |
| A21 | Completion requirement alignment | WARN | Current approved and implemented threshold is 20%; attached requirement says 50%. |
| A22 | Real hosted AI generation, accuracy and timeouts | BLOCKED | The free-only OpenRouter request fell back to local rules after 12.94 seconds. Cloud inference was not observed. Gemini/Groq account entitlement and output remain unverified. |
| A23 | Speech transcript and SMS delivery | BLOCKED | A physical transcript was not available, and local SMS is disabled. Permission coverage from the previous audit is reported separately. |
| A24 | Exhaustive all-action, field-level and failure-state coverage | BLOCKED | The page/handler matrices identify checks that were not exercised. |
| A25 | Production deployment and provider operations | BLOCKED | Hosted deployment, paid/live data and production settings are excluded from local QA. |

The baseline was **88.1/100** with 17 PASS, 1 FAIL, 3 WARN and 4 BLOCKED. After CS-QA-001, the same acceptance checks score **92.9/100**, counting FIXED as PASS: `(18 + 0.5 × 3) / (18 + 3) × 100`. Browser samples, suite cases, render samples and per-route matrix cells are separate measures. Production readiness remains open pending coverage for live integrations and the remaining moderate dependency findings.

## Prioritized findings and fix plan

| ID | Severity | Status | Reproduction and acceptance criteria |
|---|---|---|---|
| CS-QA-001 | P1 | FIXED | Both baseline exports used the generic job title and dropped the employer because the Supabase row stores those fields in `job_snapshot`. The shared formatter now gives the authorized saved snapshot precedence and retains legacy field fallbacks. Both downloaded files passed parsed-content checks. [Export handler](../src/app/api/documents/application/route.js), [Snapshot mapping](../src/lib/jobs/application-core.mjs). |
| CS-QA-002 | P1 | FIXED | Pinned Transformers.js to 4.4.0. The installed graph uses sharp 0.35.6 and no longer contains tar. The repeated npm advisory scan went from three high and seven moderate findings to zero high and seven moderate. [Lockfile](../package-lock.json). |
| CS-QA-003 | P2 | WARN | Firefox logged a CSP eval denial during the main sweep. Clean profile runs were quiet. Capture source and call site if it recurs, and retain current CSP while investigating. |
| CS-QA-004 | P2 requirements | WARN | Decide which access threshold is authoritative before considering a settings or algorithm change. The local 20% behavior and 25% journey match the prior approval. |
| CS-QA-005 | P3 | WARN | Three image-performance lint warnings remain in portfolio layout/preview. Measure LCP and thumbnail sizing before changing loading or the authorized image pipeline. |

There was no confirmed P0 in the tested cases. CS-QA-001 is verified locally. CS-QA-002 cleared the three high dependency findings. The seven remaining moderate findings stay in the lower-priority audit backlog.

## AI, documents and follow-up depth

| Feature | Provider or test mode | Result |
|---|---|---|
| Profile TXT extraction | Templates & Rules, local | HTTP 200 and four proposals for the synthetic record. The expected state was present. A real browser approval persisted state after an unchanged approved profile was verified. This confirms deterministic processing. |
| Profile invalid file | Actual endpoint, local | Invalid PDF signature returned 400. Full DOCX/PDF content extraction, mismatch resolution, Reject/Retry All and provider error latency remain blocked. |
| Gemini, Groq, OpenRouter | Admin configuration and published docs | Four cards were represented by the real Admin API. Rules was configured/default under the no-credentials audit overrides. The bounded free-only OpenRouter attempt returned HTTP 200 via `rules/templates` after 12.94 seconds, with five proposals covering four of five checked source facts. This establishes recovery via fallback. Successful cloud inference, Improve Text and tailored resume generation remain blocked. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [Groq model and free-plan limits](https://console.groq.com/docs/rate-limits), [OpenRouter free routing](https://www.openrouter.ai/docs/guides/routing/routers/free-router). |
| Resume PDF and Word | Private route and actual browser downloads | 46,318-byte journey PDF, 73,870-byte directed endpoint PDF, and a 3,776-byte DOCX opened as ZIP with `word/document.xml` containing the candidate name. |
| Cover letter and portfolio PDF | Actual private endpoints | 88,675 and 53,044 bytes. Poppler recognized both as one-page A4. The cover letter DOCX also parsed at 5,909 bytes, with the candidate name and target role in its Word XML. The 2,761-byte portfolio HTML opened offline with one embedded image and no private Storage reference. ZIP packaging was not exercised. |
| Application PDF and Word | Chrome downloads from the actual private endpoint | The fixed PDF and DOCX measured 103,654 and 6,189 bytes. Poppler and OOXML parsing confirmed the saved job title, employer, location, employment type, URL, notes and resume title in both. |
| Expanded template rendering | Actual print route in Chromium print emulation | All 36 resume fixtures and 12 portfolio fixtures returned valid A4 files. The 12 longer resume fixtures used 2–4 pages. This checks renderability and page count. Visual content clipping, pagination aesthetics and individual photo-on exports were not measured for every file. |

| Journey | Status | Remaining scope |
|---|---|---|
| A. New candidate | PASS for the core account-to-document journey | Full guided-tour mobile geometry, replay and policy on each login remain blocked. |
| B. AI profile | BLOCKED | The real local TXT Rules and approve path passed. Real cloud inference and full conflict-resolution UI remain open. |
| C. Documents | PASS for selected CRUD, downloads and publication | Actual cover letter Word and offline portfolio HTML also passed the binary/content checks. Full export visual review and ZIP remain open. |
| D. Job search | BLOCKED for full journey | Gujarat filters, saved jobs, application tracking and direct export tested. Real AI tailoring and source-refresh scheduling remain open. |
| E. Admin | BLOCKED for full journey | Real authenticated routes, user completion, tickets, draft/stale revisions and settings reads tested. Provider diagnostics, STT version restore and full jobs/admin mutation coverage remain open. |
| F. Failure recovery | PASS for the cases above | Separate auth, offline save, invalid file and stale-write checks passed. Full provider-timeout behavior remains open. |
| G. Account isolation | PASS for the tested routes | Cross-account photos, profile writes and application detail denied. Full data-isolation matrix and above-threshold export read still require tests. The attempted foreign resume export received 403 before lookup, which establishes denial at that gate only. |

All 21 local public tables reported RLS enabled. The smoke check inspected schema metadata without modifying or reporting unrelated records. The gathered screenshots use disposable accounts, and output files are ignored by Git. Disposable records and uploaded files were removed, including the audit contact, its operation log, and audit drafts. Verification queries found zero residual audit-tagged accounts, jobs, tickets or draft revisions. Supabase was restored to its checked-in email settings and inspected afterward. Auto-confirm is on, the local OTP lifetime is 3,600 seconds and the resend minimum is one second. The report and handover are the only tracked changes. The audit HTTP server was stopped after testing. No hosted services or port 3000 were changed.

## Page-by-category evidence matrix

Codes correspond to **P** PASS, **F** FAIL, **W** WARN and **B** BLOCKED. **N** means the category does not apply. A check passes only for the named test case. Layout and browser checks refer to captured rendering/overflow, not every interactive state. For a B cell, the specific action, field, or integration remained outside its recorded run.

Categories 1 functionality, 2 UI/layout, 3 CSS/theme/motion, 4 responsiveness, 5 frontend render, 6 backend, 7 Supabase, 8 Admin integration, 9 security, 10 navigation, 11 performance, 12 AI/speech, 13 accessibility, 14 SEO, 15 browser, 16 edge cases, 17 build, 18 workflow readiness.

| Page | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | Evidence / remaining focus |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | P | P | P | P | P | P | P | P | N | P | P | B | W | P | P | B | P | B | Landing navigation, FAQ, contact and keyboard regression; 5 render samples |
| `/about` | B | P | P | P | P | B | B | N | N | P | B | N | W | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin` | B | P | P | P | P | B | B | B | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/categories` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/content` | P | P | P | P | P | P | P | P | P | P | B | B | B | P | P | P | P | B | Draft and stale revision tested; 5 render samples |
| `/admin/dashboard` | B | P | P | P | P | B | B | B | B | P | P | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/jobs` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/jobs/[jobId]/edit` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/jobs/new` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/jobs/reports` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/jobs/sync` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/login` | B | P | P | P | P | B | B | B | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/admin/operations` | P | P | P | P | P | P | P | P | P | P | B | N | B | P | P | B | P | B | Contact ticket resolved via the UI; 5 render samples |
| `/admin/settings` | B | P | P | P | P | P | B | B | P | P | B | B | B | P | P | B | P | B | Real metadata reads for AI/STT; 5 render samples |
| `/admin/users` | P | P | P | P | P | P | P | P | P | P | B | N | B | P | P | B | P | B | Profile completion consistency; 5 render samples |
| `/admin/users/[userId]` | B | P | P | P | P | B | B | B | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/ai-chat` | B | P | P | P | P | B | B | N | B | P | B | B | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/applications` | P | P | P | P | P | P | P | N | P | P | B | N | B | P | P | P | P | B | Create, change status, refresh and delete; 5 render samples |
| `/candidate/applications/[applicationId]` | P | P | P | P | P | P | B | N | P | P | B | N | B | P | P | B | P | P | Live record and verified PDF/DOCX export; 5 render samples |
| `/candidate/ats` | B | P | P | P | P | B | B | N | B | P | B | B | B | P | P | B | P | B | Intentional route alias; 5 render samples |
| `/candidate/career-development` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/cover-letters` | P | P | P | P | P | P | P | N | B | P | B | B | B | P | P | B | P | B | Real CRUD and PDF; 5 render samples |
| `/candidate/cv` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/dashboard` | P | P | P | P | P | P | P | P | P | P | P | B | B | P | P | B | P | B | Journey, saved documents, applications and 25% access; 5 render samples |
| `/candidate/documents` | P | P | P | P | P | P | P | N | B | P | B | N | B | P | P | B | P | B | Saved cover letter visibility; 5 render samples |
| `/candidate/interview` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/jobs` | B | P | P | P | P | P | B | N | B | P | P | B | B | P | P | B | P | B | Gujarat search and saved job; 5 render samples |
| `/candidate/jobs/[jobId]` | P | P | P | P | P | P | P | N | B | P | B | B | B | P | P | B | P | B | Auth job detail, save and remove; 5 render samples |
| `/candidate/jobs/[jobId]/apply` | B | P | P | P | P | B | B | N | B | P | B | B | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/jobs/preferences` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/notifications` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/portfolio` | P | P | P | P | P | P | P | N | B | P | B | B | B | P | P | B | P | B | Real CRUD, publication, unpublication and PDF; 5 render samples |
| `/candidate/profile` | P | P | P | P | P | P | P | B | P | P | P | B | B | P | P | P | P | B | Profile name, photo, refresh, offline and stale write; 5 render samples |
| `/candidate/resume` | P | P | P | P | P | P | P | N | P | P | P | B | B | P | P | B | P | B | Real resume CRUD, Word and PDF; 5 render samples |
| `/candidate/resume/new` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/saved-jobs` | B | P | P | P | P | P | P | N | B | P | B | N | B | P | P | B | P | B | Saved row and refresh checked from job flow; 5 render samples |
| `/candidate/saved-searches` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/candidate/settings` | B | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/contact` | P | P | P | P | W | P | P | P | N | P | B | B | W | P | P | P | P | B | Visible heading and landing contact form flow; 5 render samples |
| `/cover-letter-examples` | B | P | P | P | W | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/document-print` | P | P | P | P | P | B | B | N | B | P | B | N | B | P | P | B | P | B | 48 parsed template prints, plus actual PDF endpoint; 5 render samples |
| `/faq` | B | P | P | P | W | B | B | N | N | P | B | N | W | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/forgot-password` | P | P | P | P | W | P | P | N | P | P | B | N | B | P | P | B | P | B | Mailpit recovery request; 5 render samples |
| `/help` | B | P | P | P | P | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/jobs` | B | P | P | P | P | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/jobs/[jobId]` | B | P | P | P | P | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/login` | P | P | P | P | W | P | B | N | P | P | B | N | B | P | P | B | P | B | Real role/session path also exercised; 5 render samples |
| `/p/[slug]` | P | P | P | P | P | P | P | B | P | P | B | N | B | P | P | P | P | B | Actual guest publication read and unpublish; 5 render samples |
| `/portfolio/[slug]` | P | P | P | P | P | P | P | N | P | P | B | N | B | P | P | B | P | B | Actual alias rendered published fixture; 5 render samples |
| `/privacy` | B | P | P | P | W | B | B | N | N | P | B | N | W | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/register` | P | P | P | P | W | P | P | N | P | P | P | N | W | P | P | P | P | B | Real signup, confirm and journey; 5 render samples |
| `/reset-password` | P | P | P | P | P | P | P | N | P | P | B | N | B | P | P | P | P | B | Independent-browser recovery, expiry and reuse; 5 render samples |
| `/resources` | B | P | P | P | W | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/resume-examples` | B | P | P | P | W | B | B | N | N | P | B | N | B | P | P | B | P | B | Intentional route alias; 5 render samples |
| `/resume-examples/[slug]` | B | B | B | B | P | B | B | N | N | P | B | N | B | P | B | B | P | B | Six example details returned HTTP 200 |
| `/resume/[slug]` | B | B | B | B | P | B | B | N | B | P | B | N | B | B | B | P | P | B | Missing/local-only state rendered; positive share unverified |
| `/signin` | P | P | P | P | W | P | B | N | P | P | P | N | W | P | P | B | P | B | Real Chrome sign-in and input regression; 5 render samples |
| `/signup` | B | P | P | P | W | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/templates` | B | P | P | P | P | B | B | N | N | P | B | N | B | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/templates/[templateId]` | B | B | B | B | P | B | B | N | N | P | B | N | B | P | B | B | P | B | 12 template details returned HTTP 200 |
| `/terms` | B | P | P | P | P | B | B | N | N | P | B | N | W | P | P | B | P | B | Authenticated or public render; action-level verification incomplete; 5 render samples |
| `/verify-email` | P | P | P | P | W | P | P | N | P | P | B | N | B | P | P | P | P | B | Mailpit and expiry paths; 5 render samples |

Matrix cells across 62 pages × 18 categories: **580 PASS, 0 FAIL, 20 WARN, 407 BLOCKED, 109 N/A**. The acceptance-check score above uses the named workflow rows and does not count page cells as independent workflow proofs.

## API and callback inventory

This table reports the checked method or boundary. BLOCKED means the end-to-end behavior for that handler is incomplete. Source discovery occurred for all entries. No scheduled job or external email provider was activated.

| Handler | Source-declared methods | Live evidence |
|---|---|---|
| `/api/admin/categories` | GET, POST, DELETE | PASS — guest/candidate boundary checked; authenticated method coverage blocked |
| `/api/admin/content` | GET, POST | PASS — fixture draft saved, invisible to guest, stale update 409 |
| `/api/admin/dashboard` | GET | PASS — authenticated page and guest/member API authorization checks |
| `/api/admin/job-reports` | GET, PATCH | PASS — guest/candidate boundary checked; authenticated method coverage blocked |
| `/api/admin/job-sync` | GET, PUT, PATCH, POST | PASS — guest/candidate boundary checked; authenticated method coverage blocked |
| `/api/admin/jobs` | GET, POST, PATCH, DELETE | PASS — guest/candidate boundary checked; authenticated method coverage blocked |
| `/api/admin/jobs/import-local` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/admin/operations` | GET, POST | PASS — owner admin read and ticket update |
| `/api/admin/settings` | PUT | PASS — role boundary checked; configuration change blocked |
| `/api/admin/speech-settings` | GET, PUT | PASS — authenticated read and candidate/guest denial; mutations blocked |
| `/api/admin/users` | GET | PASS — completion lookup and member/guest denial |
| `/api/admin/users/[userId]` | PATCH | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/credentials` | PUT, DELETE | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/generate` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/models` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/preferences` | GET, PUT | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/providers` | GET, PUT | PASS — authenticated real four-provider metadata |
| `/api/ai/test` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/ai/usage` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/account` | PATCH, DELETE | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/change-password` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/export` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/export-email` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/forgot-password` | POST | PASS — real local Mailpit reset mail |
| `/api/auth/import-data` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/login` | POST | PASS — successful member/admin, bad credentials, logout recovery |
| `/api/auth/logout` | POST | PASS — sign-out through account menu then reload |
| `/api/auth/me` | GET | PASS — live browser session hydration and cookie recovery |
| `/api/auth/register` | GET, POST | PASS — 202 mail journey and invalid input checks |
| `/api/auth/resend-verification` | POST | PASS — immediate denial and real resend |
| `/api/auth/reset-password` | GET, POST | PASS — actual reset, cookie cleared and expired link denied |
| `/api/auth/sync` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/auth/verify-email` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/contact` | POST | PASS — 201 persistence and 400/429 cases |
| `/api/contact/settings` | GET | PASS — HTTP 200; unconfigured settings shape locally |
| `/api/cron/job-alerts` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/cron/sync-jobs` | GET, POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/documents/application` | POST | FIXED — real owner PDF/DOCX preserve saved role and employer; guest 401 and other candidate 404 |
| `/api/documents/pdf` | POST | PASS — actual owner binary resume, cover letter and portfolio files; foreign gated |
| `/api/job-alerts` | GET, POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/job-alerts/[searchId]` | PATCH, DELETE | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/job-alerts/unsubscribe` | GET, POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/job-board` | POST, GET | PASS — public configured scenario and filter suite |
| `/api/jobs` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/[jobId]` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/[jobId]/report` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/activity` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/applications` | GET, POST | PASS — real create, read and dashboard counts |
| `/api/jobs/applications/[applicationId]` | GET, PATCH, DELETE | PASS — owner PATCH and DELETE, second candidate 404 |
| `/api/jobs/applications/[applicationId]/resume` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/applications/import-local` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/applications/upload` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/location` | POST, GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/saved` | GET, POST, DELETE | PASS — create, refresh, remove and matching database counts |
| `/api/jobs/saved/import-local` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/jobs/suggest` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/portfolio` | GET, POST, DELETE | PASS — owner publish, guest read, owner unpublish, then guest 404 |
| `/api/profile/extract` | POST | PASS — valid local rules text, invalid PDF 400; cloud blocked |
| `/api/profile/photo` | GET, POST, DELETE | PASS — synthetic upload and allowed/denied retrieval across roles |
| `/api/profile/review` | GET, POST | PASS — genuine browser approval persisted one field |
| `/api/resume/assist` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/resume/tailor` | POST | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/speech/settings` | GET | PASS — public settings equal Admin read; hardware transcript blocked |
| `/api/updates` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/api/user-data` | GET, PUT, DELETE | PASS — safe writes, denied cross-account, CAS and no-store |
| `/auth/callback` | GET | BLOCKED — behavior not independently exercised on a controlled fixture |
| `/auth/confirm` | GET | PASS — actual Mailpit signup and independent recovery |

## CS-QA-001 remediation verification

The Chrome test used an isolated Supabase fixture with job title `Quality Assurance Engineer` and employer `Synthetic Fixture Labs`. It checked the saved job snapshot and the authenticated application detail page, then downloaded both binaries from `POST /api/documents/application` on localhost:3001. Both filenames start with `quality-assurance-engineer-application`. A conflicting caller snapshot did not replace the persisted job details. The PDF text and Word XML contained the saved role, employer, location, employment type, URL, notes and attached resume title. Both responses used private, no-store caching. A guest received 401 and another candidate received 404. Both audit accounts and the saved record were removed. The application page currently has an attached-resume download, so the test used the application packet endpoint directly from the browser rather than an application packet button.

The targeted job/application suite and full unit suite passed, with 132 tests overall. TypeScript and the production build passed against the local worktree. The fix requires no database migration.

## CS-QA-002 dependency remediation verification

The supported Transformers.js 4.4.0 release upgraded the ONNX Runtime dependency path that previously brought in `tar@7.5.24` and resolved the previously nested `sharp@0.34.5` to `sharp@0.35.6`. No npm-wide auto-fix or unrelated package update was applied. A registry advisory scan of the new lockfile reported zero critical, zero high and seven moderate findings. [Transformers.js release notes](https://github.com/huggingface/transformers.js/releases), [sharp package](https://www.npmjs.com/package/sharp).

The installed `pipeline` and `env` exports loaded, all 132 unit tests passed, TypeScript and the production build passed, and ESLint returned zero errors with the three preexisting image warnings. Both application downloads and the guest/second-account access checks passed again on the dependency-upgraded build. Landing, live speech settings and sign-in were smoke-tested in Chrome, Edge, isolated Firefox and Playwright WebKit. These checks do not establish live speech transcription or model inference. The active speech controls use the browser speech API, and no active route mounts the old Whisper component.
