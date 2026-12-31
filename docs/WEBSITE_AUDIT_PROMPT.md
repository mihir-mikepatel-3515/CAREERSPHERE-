# Copy-paste prompt for a complete CareerSphere website audit

Act as a senior full-stack engineer and QA lead. Independently verify CareerSphere, an existing Next.js and Supabase application. Use real browser interactions and isolated local Supabase fixtures to find and fix confirmed defects, preserve the approved design, and leave a report another engineer can reproduce.

## Scope and operating rules

- Audit scope: **[enter approved page numbers, routes, or “full website”]**. If left blank, cover Pages 01–05 only. Treat Page 06 and later modules as out of scope until I explicitly authorize them. For a full website audit, use the route inventory to define modules and complete one at a time. A connected module is in scope only for the specific integration needed to verify an approved workflow.
- Work in the CareerSphere isolated worktree on `codex/testing`. Verify the actual Git HEAD, branch, working tree, local server and Supabase target before editing. Read the repository's `AGENTS.md`, `CAREERSPHERE_HANDOVER.md`, the relevant QA reports, and the installed Next.js documentation. Preserve any existing changes. Use prior reports to select and reproduce tests.
- Use `http://localhost:3001` and the isolated local Supabase stack in the `careersphere` Colima profile. Keep `http://localhost:3000`, the original checkout, and my browser sessions undisturbed. Use fresh Playwright contexts and synthetic test data. Use local Mailpit for real email. Use a real SMS or AI provider only if it is configured for authorized local testing and the test is approved to incur any charges.
- Use disposable candidate and administrator accounts. Follow the normal registration, authentication and verification flows for end-to-end tests. Respect throttling and its `Retry-After` window. Never use demo auth, fabricated responses, production data, or disabled protections as evidence of a live pass. Label simulation and unit-test coverage separately from live verification.
- Restrict security work to defensive checks on this local application. Confirm authorized and denied behavior using documented routes and fixtures. Keep passwords, API keys, tokens, private records, signed URLs and recovery links out of logs, commits, screenshots and reports.
- Keep fixes narrowly tied to confirmed issues. Preserve the stack, branding, theme, workspace layout, existing migrations and backward compatibility. Read licenses before importing any reference code. Do not push, merge, deploy, modify hosted data, or apply production migrations. Commit verified changes locally and record the hashes. Remove only fixtures created by this audit, and restore any temporary environment settings.

## Inventory and evidence

Discover the actual routes and layouts, navigation targets, actions, API handlers, auth roles, dynamic settings, storage buckets, migrations, and existing test suites. Include deep links, callbacks, downloads, legal pages, error pages and public share links when they are in scope. Mark each link and action as applicable, connected-only, or out of scope. Pick a high-risk-to-low-risk execution order.

Maintain an evidence log in the workspace as you work. Each entry should contain the route and browser, role, initial state, action taken, expected result, observed result, status, and a reproducible reference to the test, response, database check, or redacted artifact. Test the intended page after hydration. A redirect, static render, passing unit test, or HTTP 200 alone does not prove a workflow.

Use exactly these statuses:

- **PASS** when the complete stated case worked under the recorded conditions.
- **FIXED** when a reproduced issue was corrected and the original failure path passed on retest.
- **FAIL** when the stated case still fails.
- **N/A** when the functionality does not exist or does not apply. Explain why.
- **NOT TESTED** when a prerequisite is missing, only part of the case was verified, or the test could not run. Record the exact gap and what unblocks it.

## Verify these categories for every page

| # | Category | Required checks when applicable |
|---|---|---|
| 1 | Functionality | Click every button, link, action, menu, form control and CTA. Verify the result. |
| 2 | UI/UX | Layout, alignment, hierarchy, legibility, clear feedback, spacing and task completion. |
| 3 | CSS and motion | Light/dark themes, focus, hover, transitions, animation and reduced motion. |
| 4 | Responsiveness | Test at 320, 375, 390, 768, 1024, 1366 and 1920 px. Check real content, overflow, clipping and touch controls. |
| 5 | Frontend | Hydration, state, navigation, refresh, duplicate interactions and console errors. |
| 6 | Backend | Normal requests, validation, ownership, expected errors, retries and response handling. |
| 7 | Supabase | Real database records, migrations, Storage URLs and policies, persistence and data isolation. |
| 8 | Admin | Permissions, draft/published settings, stale updates and propagation to the page. |
| 9 | Auth and security | Guest, candidate A, candidate B and admin roles. Verify intended access, session lifecycle, caching, throttling, CSP and sensitive-data handling. |
| 10 | Routing | Click destinations, protected routes, back/forward, callbacks, deep links and safe redirects. |
| 11 | Performance | Document load, LCP, layout shift, key API timings and unnecessary/failed requests. Record environment and sample size. |
| 12 | AI and speech | Confirm permissions and real output, provider availability, timeouts, acceptance or rejection of suggestions, and failure states when authorized. |
| 13 | Accessibility | Keyboard navigation, visible focus, dialogs, headings, labels, error announcements, contrast and accessible names. |
| 14 | SEO | Title, description, canonical URL, Open Graph, images, public indexing and private `noindex`. |
| 15 | Browsers | Use Google Chrome, Playwright WebKit, isolated Playwright Firefox and Microsoft Edge. Identify actual engines and versions. |
| 16 | Edge cases | Empty, loading, invalid, duplicate, error, offline/retry, interrupted and concurrent states. |
| 17 | Code quality | Existing abstractions, targeted tests, migrations, TypeScript, ESLint and production-build compatibility. |
| 18 | Workflow improvements | Fix verified friction that prevents or materially complicates the intended workflow. Record the observed impact and retest. |

For private routes, use a real authorized session with actual data at every tested viewport. Test fresh browser sessions, hard reload, and back/forward where relevant. Include physical-device or hardware checks only when available. Record cases such as a real spoken transcript as NOT TESTED if playback or speech cannot be verified.

## CareerSphere workflows

- **Landing page:** Verify desktop and mobile header, navigation, hero, CTA routes, features, template previews, FAQ, contact form, footer, legal links, and theme. Use a real local contact submission and verify status or notes in the Admin Portal when enabled. Test published versus draft content, dynamic settings, and dictation granted, denied, and unavailable.
- **Sign-in and recovery:** Test email and username sign-in, role redirects, incorrect credentials, access restrictions, session persistence and logout. Verify real Mailpit reset links, expiry and reuse, new password acceptance, old password rejection, session revocation, and recovery after the real throttle window.
- **Registration and verification:** Test valid and invalid fields, duplicate protection, exactly one Auth user and candidate profile, default role, confirmation in the original and independent browsers, invalid/expired/reused tokens, resend cooldown and onboarding. Document the matching hosted Auth templates and settings as instructions for a future rollout.
- **Dashboard and documents:** Verify real candidate data, all visible controls, the configured 20% feature threshold, and access immediately below, at and above the threshold. Keep completion weights intact. Verify achievable completion states and compare Dashboard, Master Profile and Admin values. Create, edit and delete resumes, cover letters, portfolios, saved jobs and applications using their normal UI. Compare Supabase with the rendered rows, counts and statuses after each action and refresh. Verify empty states, candidate isolation, valid binary PDF downloads and displayed filenames.
- **Master Profile:** Inventory the sections and distinguish the default editor from any archive mode. For each section, exercise applicable add, edit, save, cancel and delete controls, multiple rows, required and optional fields, duplicates, dates, year-only values and current roles. Verify wizard navigation, validation and recovery. Confirm actual persistence, offline retry, independent-context stale-write rejection, cross-tab behavior, and recovery after clearing localStorage while preserving valid auth cookies. Verify private photo upload, preview, replace and remove with a synthetic image, owner-only access, and safe handling of legacy references. Check downstream data in the Dashboard, document builders and Admin Portal. Verify explicitly published photos separately from private account photos.
- **Other approved modules:** Derive specific workflows from the route inventory. For AI extraction and review, use an authorized synthetic file and verify parsing, source attribution, accept/reject controls, persistence and failure paths. For Admin, test role permissions, drafts, publishing, stale writes and visible propagation. For jobs, portfolios and public exports, verify the permission and visibility boundaries relevant to each workflow.

## Continuous end-to-end proof

On the final relevant build, run one real Chrome journey using a single newly registered candidate: Landing → Registration → Mailpit confirmation → Sign In → Dashboard → Master Profile → Photo upload → 20% unlock → Resume creation → Binary PDF download → Dashboard statistics → Logout → Sign In Again → Recover data after localStorage cleared. Verify Supabase persistence and Admin visibility for the same candidate. Keep separate test accounts and interrupted sequences identified as supplemental checks. If the legitimate signup bucket blocks the rerun, record which build passed, record the 429, and retry after the authorized cooldown when possible.

## Verification, checkpointing and final report

1. Reproduce each issue, fix its root cause, and rerun the exact steps in Chrome. Then rerun affected browser, API and integration checks. Run `npm test`, `npm run lint`, `npx tsc --noEmit`, `CI=true npm run build`, and the relevant Playwright specs against `E2E_BASE_URL=http://localhost:3001`. Report skipped or blocked runs and fixture-dependent failures explicitly. If using automated accessibility checks, keep manual keyboard checks as separate evidence.
2. After each page, immediately update the handover and audit log with actual evidence, modified files, migration or environment state, cleanup work and the next unfinished case. Commit verified changes locally. If context is running low, finish the current safe step and write a restart checkpoint including the branch, exact commit, test evidence, remaining tests, temporary settings and fixture ownership. Continue from the checkpoint. Never replace missing evidence with an assumed pass.
3. Return a concise executive summary and a detailed page-by-category matrix, with separate workflow and Master Profile section results. Include previous status, root cause, fix, evidence, final status and limitations for every outstanding issue. Report readiness per page, production-build results, separate automated and live totals, browsers and viewports, performance samples, security findings, required migrations, configuration instructions, cleanup status, modified files, local commit hashes and any manual checks still required.
4. Stop at the approved scope boundary and wait for explicit approval before extending the audit.
