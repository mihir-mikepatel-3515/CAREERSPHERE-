# Saved searches and email alerts

Apply `20261217150000_job_alerts.sql` after the existing Supabase migrations. It creates owner-protected saved searches and a service-only delivery queue; it also grants the job search RPC to the service role used by the digest worker.

Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and a long random `JOB_ALERT_UNSUBSCRIBE_SECRET`. Set `NEXT_PUBLIC_APP_URL` and `CAREERSPHERE_BASE_URL` to the production host. Verify the sender domain in Resend before sending real alerts.

The Vercel daily cron calls `/api/cron/job-alerts` at 03:00 UTC using `CRON_SECRET`. Daily searches are queued each day; weekly searches are queued every seven days. The queue claims work with `FOR UPDATE SKIP LOCKED`, retries delivery errors with backoff, and sends a visible unsubscribe link plus the `List-Unsubscribe` and one-click POST headers supported by Resend.

Candidates can save a search from the job board, then change the cadence or pause it under **Candidate → Career & Jobs → Saved Searches & Alerts**. The unsubscribe token is signed by the server and contains no email address.
