# CareerSphere verification · 29 December

## Initial recovery checklist (superseded below)
- **Completed** Private backup /Users/mihirpatel/CareerSphere_Backups/resume-20261229-105449 verified including pg_restore inventory. Worktree codex/testing. 61 page attempts and 37 serial retries. 69 units passed. Lint zero errors, eight warnings. SmartApplyModal no longer imports upsertApplication. storage.js still exports it. Earlier auth evidence in qa/royal/AUTH-REPAIR.md.
- **Partially completed** Job search speed, tracker integration, secondary pages and Job Sync recovery. 12/15 E2E passed including admin separation and landing workflows.
- **Failed** SQL timeout, member login during Supabase outage and Check Missing Info visibility after reload. Smoke 9/10. xAI HTTP 400.
- **Pending** Local SQL verification and deploy to disposable local DB, focused Chrome regression, three failed E2E cases, smoke, build and final route run.
- **Not tested fully** Every individual control and provider action, three independent unseeded journeys from registration through downloads, print dialogue, all exports and page-by-page visual quality.

Smoke 10/10 passed after replacing local discover_jobs via supabase/migrations/20261229050000_discovery_page_labels.sql. Applied directly with psql, no hosted or ledger changes. QA02–06 and QA08 passed in visible Chrome. Details in ../BUG_TRACKER.md. No write sent to change provider settings.

## Confirmed results
- Playwright in headed Google Chrome. Original 12/15, rerun of three passed search and application. The document test passed the original issue and timed out on CV reload. Final focused rerun passed after waiting for the authenticated shell. Thus 15 distinct cases passed across runs. Existing demo OTP enabled only for local development. Cross-user write received 403. Earlier admin, rate-limit, recovery and session results in qa/royal/AUTH-REPAIR.md.
- Separate synthetic member journeys via /tmp/paths.mjs passed manual entry, PDF upload and composer text, then manual completion, builder unlock, editing, template switch, save, reopen and download. Upload and composer used Review & Approve. These three accounts were provisioned with local Auth Admin. Registration itself used the real app registration API in the E2E suite. No single run combined every step of each journey.
- Exports in careersphere-qa-artifacts/documents (ignored). PDFKit read all nine pages across six current downloads. Selectable text present, zero nonempty character boxes outside the media bounds. Visual review included every page of the four-page CV, all three journey documents and edited letter. Empty plan persisted on reload. Prior portfolio publish, open and HTML export reported in qa/royal/exports.json.
- 21 local public tables had row security enabled. discover_jobs runs as invoker. No hosted DB changes. Local inventory query returned 20,594 distinct active dedupe keys with HTTP(S) source and no known expiry. Sources include Himalayas, JobTech, Greenhouse, Jobicy, Ashby, Arbeitnow, We Work Remotely, RemoteJobs, Lever, Remote OK, SmartRecruiters and Remotive. No active direct OJAS or GPSC URL. No claim of individual employer verification. Ranking is by 100-row windows. New page cursor successfully reached 140 unique non-expired listings.
- Prior local provider status records show verified inference for Gemini, Groq, OpenRouter free and local Ollama. Rules ready. Discovery only on OpenAI, Anthropic, Mistral and DeepSeek. xAI returned 400. No paid generation.

## Regression
Second sweep completed 61/61 route attempts, 366 DOM viewport/theme samples, 2914 visible control occurrences with repeats, 14 sampled clicks outside workflow tests, 5/5 anonymous protected dynamic redirects. No recorded root overflow, page exceptions or detected hydration errors in this sweep. Separate checks confirmed missing-template handling, legacy and CV link destinations, 12 initial and 37 expanded resumes, preview, and eight public headers at 390/768/1440 in dark mode. Do not infer exhaustive UI coverage. Privacy-sensitive settings views were excluded from screenshot capture.

## Files in this repair pass

- src/app/admin/jobs/sync/page.js
- src/app/api/job-board/route.js
- src/app/candidate/career-development/CareerDevelopmentClientPage.js
- src/app/candidate/career-development/page.js
- src/app/candidate/interview/InterviewClientPage.js
- src/app/candidate/interview/page.js
- src/app/candidate/notifications/NotificationsClientPage.js
- src/app/candidate/notifications/page.js
- src/app/components/applications/ApplicationsPage.js
- src/app/components/jobs/AggregatedJobBoard.js
- src/app/focus/Workspace.js
- src/app/focus/Gallery.js
- src/app/globals.css
- src/app/templates/[templateId]/page.js
- src/data/resumeTemplates.js
- src/lib/jobs/application-history.mjs
- supabase/migrations/20261229050000_discovery_page_labels.sql
- tests/application-history.test.mjs
- tests/template-links.test.mjs
- e2e/job-discovery.spec.js
- e2e/local-profile-documents.spec.js
- BUG_TRACKER.md
- QA_AUDIT.md
- QA_PROGRESS.md
- docs/QA_AUDIT.md
- docs/AGENT_HANDOVER.md
- docs/DEVELOPMENT_PROGRESS.md
- qa/final/after.json
- qa/final/before.json
- qa/final/retry.json

## Final checks
- PASS npm test 70/70, npm run test:smoke 10/10, npm run lint 0 errors and 8 existing image warnings, npm run build 123/123 static outputs. All 15 distinct Playwright specs passed across runs. Revised job-discovery spec passed again after the portal changes. The gallery follow-up verified loading and preview without rerunning every export on every template.
- 24 tracker entries. 20 verified resolutions or successful retests, including transient QA12. QA01 load sensitivity and QA15 server cancellation are partial. QA07 xAI credential rejected and QA18 upstream official notices are blocked. See ../BUG_TRACKER.md for individual findings. No admin bypasses, real submissions or production changes.
- NOT TESTED exhaustively: every individual component/interaction, every API mutation and invalid input, all template/print dialog variants, all third-party application pages, hosted behavior, and visual accessibility at every size. The counts in the audit are screen samples. Do not certify release readiness from these alone.
