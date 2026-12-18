# CareerSphere authentication verification

Local branch careersphere-demo. No deployment or hosted database changes. Review the migration before release. The results below cover the local implementation only.

## Architecture and configuration

Supabase SSR supplies password sessions. The proxy refreshes the session and checks getUser. The protected admin layout repeats the server check under Suspense. The login page lives in a separate route group at the same /admin/login address. The admin APIs retain handler checks and the proxy rejects guests with 401 and members with 403. No admin server actions were found. Normal accounts retain the existing member role. Only trusted app_metadata.role set through an authorized Supabase administrator operation identifies admins. Existing profile-only administrators need review. Navigation is conditional and admin logout leaves the current document. Private responses use no-store in the proxy. Access denied redirects members to their dashboard.

Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (legacy NEXT_PUBLIC_SUPABASE_ANON_KEY), and server-only SUPABASE_SECRET_KEY (legacy SUPABASE_SERVICE_ROLE_KEY). Apply the existing schema and rate-limit RPC plus the registration migration in an isolated database before integration testing. Configure the site URL and allowed /auth/confirm callbacks. Keep production email confirmation enabled. Production uses Supabase signup and email confirmation. Production SMS is not implemented.

The migration adds nullable usernames for legacy users, normalized uniqueness, a new-user trigger, a service-only duplicate check and narrower profile update grants. It preserves existing row policies. Legacy mobile collisions abort the transaction and require owner review. The application depends on the new RPC for registration and username column for username login. No live schema or RLS assertions were run.

For local demo only use a disposable local Supabase project at http://127.0.0.1:54321 with matching local keys, DEMO_OTP_ENABLED=true and DEMO_OTP_CODE=12345 under npm run dev. Omit both flags in hosted environments. Demo email login resolves a synthetic address. Use username for ordinary local members in that mode. Only the synthetic identity is confirmed. The supplied address is stored separately in server-controlled demo metadata. The demo never sends a signup message. Do not use real personal data or reuse the local database in production.

The server stores the registration fields and current step for 15 minutes in process memory behind a random HttpOnly SameSite Strict cookie. Restarting the process loses progress. Passwords stay in the form until submission and must be re-entered after refresh. Both codes must pass in order. Resend resets a 30-second cooldown. Completion removes the session and returns to login. The existing rate limit RPC gates sign-in and registration.

For live OTP, use a shared transactional challenge store, bind each challenge to the destination and registration, and replace the demo comparison and resend with provider verification and delivery. Enforce expiry, attempt limits and single use. Use verified provider results for actual email and phone confirmation and remove the synthetic account path from that flow. Test recovery, duplicate races, and sign-out in staging.

## Test record

Chromium ran against an isolated development copy with a temporary local HTTP double for Supabase. It simulated rate limits, duplicate email and account creation, and returned invalid credentials for password requests. It did not persist accounts. PASSED refers only to the indicated scope. Browser tests preceded final validation wording, account error handling, admin loading/history and demo configuration guard edits. Lint, unit tests, build and production rejection ran after edits.

| # | Result | Evidence or gap |
|---|---|---|
|1|PASSED|Example.org advanced to verification|
|2|PASSED|Malformed email returned 400|
|3|PASSED|Duplicate fixture returned 409, real uniqueness unverified|
|4|PASSED|Invalid mobile returned 400|
|5|PASSED|Mixed-case reserved username returned 400|
|6|PASSED|Password mismatch returned 400|
|7|PASSED|Email code advanced to mobile|
|8|PASSED|Incorrect email code displayed an error|
|9|PASSED|Mobile code advanced to creation|
|10|PASSED|Incorrect mobile code displayed an error|
|11|PASSED|Countdown and resend after reload|
|12|PASSED|Early creation returned 409 at both stages|
|13|PASSED|Simulated creation and automatic login-page redirect|
|14|NOT VERIFIED|Valid member credentials unavailable|
|15|NOT VERIFIED|Fixture rejection returned 401, no real password comparison|
|16|NOT VERIFIED|Unknown fixture returned 401, no real account lookup|
|17|PASSED|Submitting padded mixed-case admin opened /admin/login|
|18|NOT VERIFIED|No isolated admin credentials|
|19|NOT VERIFIED|No authenticated member fixture|
|20|NOT VERIFIED|Guest redirected correctly, member check pending|
|21|NOT VERIFIED|Guest API returned 401, member check pending|
|22|NOT VERIFIED|Account endpoint and database role restrictions require integration tests|
|23|NOT VERIFIED|Admin website access pending|
|24|NOT VERIFIED|Admin dashboard access pending|
|25|NOT VERIFIED|Logout and back navigation pending|
|26|NOT VERIFIED|Registration refresh passed, signed-in refresh pending|
|27|NOT VERIFIED|No expired session fixture|
|28|PASSED|Local production server returned 403 with demo flag and correct code|
|29|NOT VERIFIED|Login width checks passed at 375, 820 and 1440 px, full device flows pending|
|30|NOT VERIFIED|No uncaught page errors observed. Expected 400 and 401 responses. Full console and network audit pending|
|31|PASSED|100 pages generated, lint clean, 10 existing unit tests passed. Request-header prerender notices from rate limiter|
|32|NOT VERIFIED|No Vercel deployment or environment inspection|

## Changed files

- next.config.mjs and src/proxy.js
- src/app/admin/layout.js and src/app/admin/login/page.js moved to src/app/(public-admin)/admin/login/page.js (login page only)
- src/app/api/auth/account/route.js, src/app/api/auth/login/route.js, src/app/api/auth/register/route.js and src/app/auth/confirm/route.js
- src/app/components/admin/AdminShell.js, src/app/components/auth/MembershipForm.js, src/app/components/auth/Verification.js and src/app/components/auth/Verification.module.css
- src/app/components/layout/Navbar.js and src/app/components/layout/Footer.js
- src/lib/authValidation.js, src/lib/memberAuth.js, src/lib/server/demoRegistration.js and src/lib/supabase/userMapper.js
- supabase/migrations/20261218090000_registration.sql and docs/auth-verification.md
