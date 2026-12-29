# CareerSphere authentication repair · 29 December 2026

## Evidence and recovery

At inspection only port 3000 was listening. Its process was in careersphere-codex on codex/testing. The Next development log had two admin-login Supabase rate limiter fetch failures. Local configuration resolved to http://127.0.0.1:54321. The careersphere Colima profile was stopped and port 54321 was closed. The old catch in src/lib/server/rateLimit.js (enforceRateLimit) attributed any transport, response or database failure to an unapplied migration or missing key. A missing setting would have taken a different earlier branch.

The existing Colima profile was started. Its existing Supabase Auth, REST, Kong and Postgres services came back. No new database was created. The server-side key succeeded at the privileged RPC and local Auth Admin API. No credential replacement or manual server restart was needed. The pre-existing port 3000 server later required a restart for a separate PDF origin mismatch. Port 3001 was absent, so its manual instance was started using .next-manual. Both processes use the same source and local environment. There was no browser interaction on port 3001.

|Setting|Status|
|---|---|
|NEXT_PUBLIC_SUPABASE_URL|SET|
|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY|SET|
|SUPABASE_SECRET_KEY|SET|
|SUPABASE_SERVICE_ROLE_KEY (legacy alternative)|MISSING|
|NEXT_PUBLIC_SUPABASE_ANON_KEY (legacy alternative)|MISSING|
|ADMIN_SESSION_SECRET (optional separate signing key)|MISSING|

The legacy settings are unnecessary with both current keys set. Admin sessions currently use the configured server-secret fallback. The rate-limit key is resolved in src/lib/supabase/server-config.mjs and used by src/lib/supabase/admin.js. Member sessions use the cookie-aware SSR client. No private key belongs in a NEXT_PUBLIC variable. Literal scans of 201 production and 805 development JS, JSON and source-map files found no configured server secret. These are limited scans, not a general security certification.

## Database

Migration 20261217140000_api_rate_limits.sql was already recorded in supabase_migrations.schema_migrations. RLS was enabled on public.api_rate_limits. Neither anon nor authenticated had direct table DML privileges or EXECUTE on public.consume_api_rate_limit(text, integer, integer). service_role had both. The existing function uses an atomic INSERT ON CONFLICT update. No migration was applied, no rows were cleared, and no new privileged function was created. Existing members and documents were preserved. Disposable QA users, test documents and rate-limit records were created. No real email or external application was sent.

Four unrelated migration versions were absent from the ledger. Their schema effects were not inferred from the ledger alone. They were left alone pending independent review.

- 20261223060000_profile_photos_storage.sql
- 20261223143000_portfolio_publications.sql
- 20261228040000_job_discovery.sql
- 20261228041000_job_context.sql

## What changed

- Local npm run dev checks Auth and the actual protected RPC first. On this Mac it starts the existing careersphere profile when the local gateway is unreachable and the VM is stopped. It fails closed when configuration is invalid. It never initializes a new project. If the VM is stopped while Next is already running, use `colima start -p careersphere`. The server reconnects on later requests.
- The local launch paths now bind the port-specific URL and independent cache. Use `bash scripts/dev-servers.sh start-agent` for 3000 and `bash scripts/dev-servers.sh start-manual` for 3001 when those servers are stopped.
- The limiter returns a generic 503 on unavailable infrastructure. Actual quota exhaustion returns 429 and Retry-After. Diagnostic logs now use scope, reason and allowlisted code format. The administrator form has a bounded request, immediate submission lock, accessible errors, password toggle and branded busy state.
- Verified user IDs now separate AI, profile, document transfer and personalized job search limits for members on the same network. Guest and sign-in limits remain shared per operation and IP. On a shared development IP, registration can therefore be temporarily throttled after QA. No shared records were reset.
- Authentication uses POST /api/auth/login with role admin, stateless verification and server-controlled app_metadata. The server signs a separate HttpOnly admin cookie. The proxy, admin layout and API recheck access. Browser logout uses POST /api/auth/logout?scope=admin. Password recovery was tested only for a disposable member. Fixed OTP is limited to the local development setup and blocked by the production and hosted guards.

## Verification

|Test|Observed result|
|---|---|
|Administrator availability|A confirmed admin with a password and server-controlled role existed before this run. A separate synthetic admin completed actual sign-in. No personal password was read, tested or reset.|
|Chrome administrator UI|Invalid password 401, enabled retry, valid 200, duplicate click sent one request, /admin/dashboard loaded after refresh, /api/admin/content returned 200, sign-out cleared access, expired browser cookie redirected to /admin/login. Dark 390 and light 1440 passed width checks.|
|Authorization|The administrator separation Playwright spec passed. Guest and ordinary member were denied admin content. A different authenticated member could not overwrite another account's saved data (403).|
|Member workflow|Real four-stage local registration and demo OTP through Chrome's request context. Browser forgot-password, OTP verification, reset and login passed. Old password was rejected. No real emails.|
|RPC concurrency|Eight concurrent calls from two independent Supabase clients shared one disposable three-request window. Exactly three passed. A request after 3.2 seconds succeeded. Anonymous RPC call denied. No forced database restart.|
|AI protection|Valid local rules-based extraction and text improvement returned 200. Validation-only requests filled the isolated quotas. Requests 11 and 21 respectively returned 429 with positive Retry-After. A second member could still extract. No paid inference.|
|Configuration faults|Missing and invalid server credentials were rejected in separate startup probes. Unit checks covered unavailable transport, schema and permission classifications. No intentional outage was imposed on the running servers.|
|Remaining workflow regression|Real embedded review and approval, saved resume and CV, both private PDF downloads, job tabs and cross-member isolation passed in 53.1 seconds on rerun. The earlier export failure was traced to the wrong port in the configured origin.|
|Server and browser|Zero unexpected errors in the completed member Chrome run. No ERROR entries or HTTP 5xx observed in the restarted automated server logs during the verification window. Expected 400/401/403/429 test responses were present.|
|Automated checks|66 unit tests passed. Four targeted HTTP smoke tests passed. Both targeted Playwright cases passed across separate runs. Lint reported zero errors and eight existing PortfolioPreview.js image warnings. The production build completed TypeScript and generated 123 pages with built-in copy fallback warnings.|
|Scope|No hosted database, no push, merge, deployment or paid service. The broader design and performance audit remains partial. This run did not exercise every protected handler to exhaustion, test a real production mailbox, or test simultaneous traffic from the manual server.|

## Rate-limit inventory

Source audit of direct enforceRateLimit call sites. Windows are in seconds. Scope names denote separate counters. Auth login splits admin-login and auth-login. Recovery splits auth-forgot-password (10) and auth-forgot-verify (15). Blank window declarations use the default of 60 seconds.

|API | Scope | Limit | Window | Per verified user when available |
|---|---|---|---|---|
| /api/admin/content | site-content | 30 | 60 | Yes |
| /api/admin/operations | ops | 40 | 60 | Yes |
| /api/admin/settings | contact-settings | 20 | 60 | Yes |
| /api/ai/credentials | ai-credentials | 20 | 600 | Yes |
| /api/ai/generate | ai-generate | 20 | 3600 | Yes |
| /api/ai/models | ai-models | 60 | 60 | Yes |
| /api/ai/preferences | ai-preferences-read | 60 | 60 | Yes |
| /api/ai/preferences | ai-preferences-write | 30 | 60 | Yes |
| /api/ai/providers | ai-providers | 60 | 60 | Yes |
| /api/ai/providers | ai-policy | 20 | 600 | IP |
| /api/ai/test | ai-provider-test | 20 | 600 | Yes |
| /api/ai/usage | ai-usage | 60 | 60 | Yes |
| /api/auth/change-password | auth-change-password | 5 | 3600 | Yes |
| /api/auth/export | auth-export | 5 | 86400 | Yes |
| /api/auth/export-email | auth-export-email | 3 | 86400 | Yes |
| /api/auth/forgot-password | rateScope | action === "verify" ? 15 : 10 | 3600 | IP |
| /api/auth/import-data | auth-import | 10 | 3600 | Yes |
| /api/auth/login | scope | 10 | 600 | IP |
| /api/auth/register | demo-step | 30 | 600 | IP |
| /api/auth/register | auth-register | 5 | 3600 | IP |
| /api/auth/resend-verification | auth-resend-verification | 5 | 3600 | IP |
| /api/auth/reset-password | auth-reset-password | 10 | 3600 | Yes |
| /api/contact | contact | 5 | 600 | IP |
| /api/documents/pdf | document-pdf | 12 | 60 | Yes |
| /api/job-alerts/[searchId] | saved-search-update | 30 | 3600 | Yes |
| /api/job-alerts/[searchId] | saved-search-delete | 30 | 3600 | Yes |
| /api/job-alerts | saved-search-list | 60 | 60 | Yes |
| /api/job-alerts | saved-search-create | 20 | 3600 | Yes |
| /api/job-board | public-job-search | 60 | 60 | Yes |
| /api/jobs/[jobId]/report | job-report | 10 | 3600 | Yes |
| /api/jobs/[jobId] | public-job-detail | 120 | 60 | IP |
| /api/jobs/applications/upload | resume-upload | 10 | 3600 | Yes |
| /api/jobs/location | job-reverse-geocode | 30 | 60 | IP |
| /api/jobs | public-jobs-live | 60 | 60 | IP |
| /api/jobs/suggest | public-job-suggestions | 90 | 60 | IP |
| /api/portfolio | portfolio-publish | 30 | 60 | Yes |
| /api/profile/extract | profile-extract | 10 | 3600 | Yes |
| /api/profile/photo | profile-photo-upload | 20 | 600 | Yes |
| /api/resume/assist | resume-ai-assist | 20 | 3600 | Yes |

## Modified files

- `.env.example`
- `package.json`
- `playwright.config.js`
- `scripts/dev-servers.sh`
- `scripts/ensure-local-auth.mjs`
- `scripts/focus-paths.mjs`
- `scripts/local-engines.config.mjs`
- `scripts/next-dev.mjs`
- `scripts/verify-auth-local.mjs`
- `scripts/verify-local.mjs`
- `src/app/(public-admin)/admin/login/page.js`
- `src/app/api/ai/credentials/route.js`
- `src/app/api/ai/generate/route.js`
- `src/app/api/ai/models/route.js`
- `src/app/api/ai/preferences/route.js`
- `src/app/api/ai/providers/route.js`
- `src/app/api/ai/test/route.js`
- `src/app/api/ai/usage/route.js`
- `src/app/api/auth/export-email/route.js`
- `src/app/api/auth/export/route.js`
- `src/app/api/auth/import-data/route.js`
- `src/app/api/auth/login/route.js`
- `src/app/api/job-board/route.js`
- `src/app/api/profile/extract/route.js`
- `src/app/api/profile/photo/route.js`
- `src/app/api/resume/assist/route.js`
- `src/lib/server/rateLimit.js`
- `src/lib/server/rateLimitFailure.mjs`
- `tests/auth-protection.test.mjs`
