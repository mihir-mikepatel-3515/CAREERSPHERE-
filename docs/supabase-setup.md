# Supabase project setup

1. In Supabase, open **Project Settings → API** and copy the Project URL and publishable key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Restart the Next.js dev server after changing either value; public variables are embedded in the browser bundle at build time. For older projects that only have an anon key, `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted as a fallback.
2. Copy the server-only secret key into `SUPABASE_SECRET_KEY`. A legacy `SUPABASE_SERVICE_ROLE_KEY` also works. Keep this key out of browser code and `NEXT_PUBLIC_` variables.
3. Initialize the database in **SQL Editor** by running `supabase/schema.sql` from the repository root. This creates the base profile tables and the complete CareerSphere schema with row-level security. Then run every file under `supabase/migrations/` in ascending filename order to apply incremental updates. The schema and migrations are safe to re-run; they do not delete existing profile records.
4. Under **Authentication → URL Configuration**, set the local Site URL to `http://localhost:3000`. Add these Redirect URLs:
   - `http://localhost:3000/auth/confirm`
   - `http://localhost:3000/reset-password`
   - `https://YOUR_PRODUCTION_HOST/auth/confirm`
   - `https://YOUR_PRODUCTION_HOST/reset-password`
5. Under **Authentication → Providers → Email**, enable email/password sign-in. Choose whether to require email confirmation. If confirmation is enabled, the app routes signup and resend links through `/auth/confirm`; password recovery links return to `/reset-password`.
6. Create an admin by setting `app_metadata.role` to `admin` through a trusted server-side Supabase Auth admin operation. Do not use user-editable `user_metadata` for admin authorization.
7. Set `CRON_SECRET` to a long random value in local and hosting secrets before enabling the Vercel cron jobs or calling `/api/cron/sync-jobs`.

## Vercel environment variables

In the Vercel project's **Settings → Environment Variables**, set the matching Supabase values separately for every environment where the app runs:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `SUPABASE_SECRET_KEY` for server-only admin, rate-limit, and other privileged operations

Apply the public URL/key to Development, Preview, and Production as needed, and redeploy after changing them so the browser bundle is rebuilt. Keep `SUPABASE_SECRET_KEY` server-only and do not give it a `NEXT_PUBLIC_` prefix. The repository's `vercel.json` defines cron schedules only; it does not configure project environment variables.

The private `candidate-resumes` bucket and its per-user policies are configured by `supabase/schema.sql` and the candidate Storage migration. The schema file is required for the initial installation; the migrations alone are incremental and do not create the base `profiles` and `user_data` tables.
