# Job sync operations

CareerSphere only imports from documented APIs, official public feeds, or feeds for which an operator has partner authorization. It does not scrape job-board pages. Missing optional credentials cause that provider to be skipped.

## Provider credentials

| Provider | Environment values |
| --- | --- |
| Adzuna | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`; optional `ADZUNA_COUNTRIES`, `ADZUNA_CATEGORIES` |
| Jooble | `JOOBLE_API_KEY`; optional `JOOBLE_SEARCH_QUERY`, `JOOBLE_LOCATIONS` |
| Naukri | `NAUKRI_PARTNER_API_KEY`, `NAUKRI_PARTNER_FEED_URL` from an approved partner integration |
| Upwork | `UPWORK_API_TOKEN`, `UPWORK_API_ENDPOINT` from an authorized official API integration |
| Freelancer | `FREELANCER_API_TOKEN`, `FREELANCER_API_ENDPOINT` from an authorized official API integration |
| Configured RSS/XML | `JOB_RSS_FEED_URLS`, comma separated HTTPS feed URLs whose reuse is permitted |
| We Work Remotely | Optional `WWR_RSS_FEED_URLS`; defaults to its public RSS categories |
| Public API providers | RemoteOK, Remotive, Arbeitnow, and The Muse use their published APIs/feeds and need no key |

`JOB_PROVIDER_MAX_PAGES` caps the page cursor for Adzuna and Jooble (1–30). `JOB_PROVIDER_DELAY_MS` controls the minimum spacing per provider (250–10000 ms; default 800 ms). Provider calls retry temporary errors and honor bounded `Retry-After` delays.

## Local first sync

1. Apply `supabase/migrations/20261217090000_job_marketplace.sql` and `supabase/migrations/20261217100000_sync_queue_claim.sql` in order.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `CRON_SECRET` in `.env.local`. Set any provider credentials you want to enable.
3. Start CareerSphere with `npm run dev`.
4. Run `npm run sync:jobs`. It enqueues provider work and processes one batch by default. Run it again to process more. Set `JOB_SYNC_LOCAL_MAX_BATCHES=50` to bound a longer local run to at most 50 batches.
5. Inspect **Admin → Jobs → Sync** for per-provider results and queue progress.

The queue claimant uses `FOR UPDATE SKIP LOCKED`, so multiple cron invocations can work safely. The endpoint processes at most two units per request with a 50-second application budget. Units that fail are retried with exponential backoff and become terminal after six attempts. A daily enqueue refreshes the provider work list; the 15-minute worker drains due units. Jobs unseen for 30 days expire; records expired for over 90 days are hidden/archived while their application snapshots and saved references remain intact.

## Search and application workflow

The public `/api/jobs/suggest` endpoint serves bounded title, skill, location, and database-derived company suggestions. Location taxonomy prioritizes Gujarat, then nearby hubs, India, and international locations; `Remote` and `Work from Home` remain available at the top. The client debounces requests, cancels stale requests, and keeps a short-lived bounded cache. Taxonomy entries are search terms only and do not imply that a matching vacancy exists.

The job finder searches the existing indexed job catalog and displays provider-sourced results separately from outbound Naukri, Upwork, and Freelancer search links. Those links open searches on the external portal; they are not imported listings or applications. Portals control their own result availability and filters. Their URL formats are best-effort and are not represented as authorized provider integrations.

CareerSphere-managed applications require at least 60% Master Profile completion and valid core details (contact information, designation, location, skills, a qualification, and a professional summary). The application API enforces this server-side. External application records begin as `started`; a candidate must confirm submission before changing the status from Started to a later stage. CareerSphere cannot verify submission or receive employer status updates. The migration `20261218102334_job_application_start_tracking.sql` adds the start timestamp, permits a null applied timestamp until submission is confirmed, and prevents duplicate external-job tracking records per user.

Guest job searches and pending application return paths are stored in separate, validated browser-storage entries and expire after 24 hours. Return paths are restricted to internal job-detail routes; completing a profile returns the candidate to the saved job without submitting an application automatically.

## Scheduled sync options

Vercel runs daily job enqueue with an initial batch and daily alerts. Set `CRON_SECRET` and the Supabase/provider values in the deployment environment. For additional batches every 15 minutes, configure GitHub Actions repository secrets `CAREERSPHERE_BASE_URL` (the deployed HTTPS origin) and `CRON_SECRET` (matching Vercel). Missing secrets produce a scheduled warning and block manual runs. Manual dispatch enqueues jobs and processes a batch. Check the response and queue after enabling.

### Optional Supabase Cron (`pg_cron` + `pg_net`)

Enable `pg_cron`, `pg_net`, and Vault in Supabase. Store the deployed base URL and the same `CRON_SECRET` in Vault; never put the secret literal in the SQL below. `pg_net` queues request headers until delivery, so restrict database access to trusted operators.

```sql
select vault.create_secret('https://<your-deployment-host>', 'careersphere_base_url');
select vault.create_secret('<same-value-as-CRON_SECRET>', 'careersphere_cron_secret');

select cron.schedule(
  'careersphere-sync-enqueue-daily',
  '17 2 * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'careersphere_base_url') || '/api/cron/sync-jobs',
      headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'careersphere_cron_secret')),
      body := '{"action":"enqueue"}'::jsonb,
      timeout_milliseconds := 50000
    );
  $$
);

select cron.schedule(
  'careersphere-sync-process-every-15-minutes',
  '*/15 * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'careersphere_base_url') || '/api/cron/sync-jobs',
      headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'careersphere_cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 50000
    );
  $$
);
```

## Additional public feeds

- [Jobicy](https://jobicy.com/jobs-rss-feed) supplies remote vacancies. Keep the provider name and public Jobicy job URL on the card and detail view. Use the server-side cursor for sequential batches of 50 listings. Jobicy cursors expire after 24 hours. A paused test queue can require a fresh traversal after expiry.
- [Arbetsförmedlingen JobSearch](https://data.jobtechdev.se/dataservice/) supplies Swedish public employment listings under CC0. The adapter reads the first 2,000 search results in pages of 100 within the [API offset bounds](https://jobsearch.api.jobtechdev.se/swagger.json). Moving offsets can overlap or skip records during updates. This is a recent window, not a full JobStream snapshot. Only records with supported working hours and a matching official Platsbanken ID and URL are imported.

Both feeds use source and external ID for upserts. Search groups records by normalized job title, employer and location. Separate source rows preserve original links. Reworded postings can escape grouping, and different vacancies with identical attributes can share one result. Counts in the UI come from the searchable index. Never total provider inventories to estimate unique vacancies.

With the isolated server and local inventory running, use `node scripts/check-job-sources.mjs` to verify the source filters and card-to-detail links without visiting an employer or submitting an application.
