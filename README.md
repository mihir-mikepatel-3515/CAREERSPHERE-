# CareerSphere

CareerSphere is a Next.js 16 App Router career workspace with Supabase as its only application backend. Supabase Auth manages accounts and sessions, Postgres stores profiles and job/application data, and a private Supabase Storage bucket stores candidate resumes.

## Local setup

Requirements: Node.js 20.9 or newer and npm.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and enter the Supabase project URL, publishable key, and server-only secret key. Keep `.env.local` private.
3. Apply every SQL file in `supabase/migrations/` in filename order in the Supabase SQL Editor. Configure the Auth email redirect URLs described in `docs/supabase-setup.md`.
4. Start the app with `npm run dev` and open http://localhost:3000.

The `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) is server-only. Never add it to a `NEXT_PUBLIC_` variable or browser import. If Supabase settings are missing, database-backed features show a setup error instead of substituting sample jobs.

## Jobs and providers

The public job board reads active listings from Supabase. Sync uses provider APIs and partner feeds that allow reuse. Providers without credentials are skipped. Set `CRON_SECRET` before configuring the Vercel cron, GitHub Actions workflow, or optional `pg_cron` caller. Setup, provider credentials, and the first local sync command are in [`docs/job-sync.md`](docs/job-sync.md).

Candidates can save filtered searches and opt into daily or weekly email alerts through Resend. Alert delivery and one-click unsubscribe setup are in [`docs/job-alerts.md`](docs/job-alerts.md). Job pages include JobPosting structured data, and the sitemap lists active Supabase job listings.

Sample job records are opt-in: set `SEED_SAMPLE_JOBS=true` in the environment and run `node scripts/seed-sample-jobs.mjs`. The application never loads sample listings as a fallback.

## Data and account features

Candidate applications, saved jobs, reports, and private resumes are account-bound Supabase data. The profile workflow keeps user drafts and display preferences in browser storage; that local storage is not used as an authentication source. Account exports and imports use the account endpoints, and account deletion removes the user's stored resume files before deleting the Auth user.

The cookie banner uses necessary session cookies and asks separately before sending optional Sentry diagnostics. Configure a Sentry project and `NEXT_PUBLIC_SENTRY_DSN` to enable error reporting.

## Commands

```bash
npm run dev       # Start the development server
npm run lint      # Run ESLint
npm run build     # Create a production build
npm test          # Run backend and data-flow unit tests
npm run test:e2e  # Run Playwright browser checks
npm run sync:jobs # Run a bounded local sync batch
npm run start     # Start the production build
```

Browser tests can use `E2E_BASE_URL` to target an already running app. Authenticated flows need the E2E Supabase credentials documented in the test setup. CI runs lint, build, and unit tests.
