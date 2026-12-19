# CareerSphere local audit, 19 December 2026

Scope is the codex/testing worktree on localhost port 3001 and its disposable Supabase database. The backup is outside Git. Its private MANIFEST describes recovery. Verify checksums before recovery and use a fresh disposable target. Never import local auth records or secrets into hosting.

## Database and operations

Local migration 20261219050000_operations.sql follows the existing job schema. Review it separately before any promotion. It adds support requests, published updates, the operations log, aggregate reporting, application follow-up and portfolio fields, owner-readable application events and updated job search. Existing applications have no reconstructed history before the trigger. Administrative writes use server-side credentials after role checks. Contact intake accepts public submissions. Treat ticket contents as private.

Visit /admin/operations to review aggregate insights, download the aggregate CSV, respond internally to tickets, manage announcements and inspect sync and activity history. Verify an announcement in a separate signed-in candidate session before unpublishing. Support notes are internal and do not send email. History is scoped to recorded actions, not every administrative event. The new reporting views do not provide hosting telemetry or billing balances.

## Job sources

The local import inserted 300 Arbeitnow, 99 RemoteOK and 13 Remotive rows. The search API returned 408 results after filtering and grouping, with 20 on the first page. The local database measured 14 MB and storage.objects held zero rows at measurement. These values change with each sync. They are not hosted quota readings. Expiration and archival affect visibility but do not impose a physical database size ceiling.

Index sync uses an authenticated queue. A scheduled enqueue also starts bounded processing. Check remaining work in the sync dashboard and process further batches if needed. No hosted schedule was changed or observed running. India and worldwide searches query live sources separately from indexed jobs. Source availability, freshness and location accuracy depend on each provider. Do not count outbound searches as imports.

Optional approved employer boards use comma-separated board-id:Company entries in GREENHOUSE_BOARDS, LEVER_BOARDS or ASHBY_BOARDS. Check provider permission and attribution before use. References are [Greenhouse](https://developers.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api). No employer boards or paid integrations were activated.

## Manual verification

1. Visit /jobs. Compare indexed filters, live India results and worldwide remote results. Open an individual result and inspect source, date, employer and location.
2. Use a dedicated candidate. Check the incomplete profile gate, complete the required fields, return to the same job and open the document studios. Inspect each saved version manually.
3. Start an application, review the tracker before following the external link and verify portfolio and follow-up details. Mark applied only after actual submission. Local QA used synthetic confirmation and did not send an application.
4. In a separate account check that the record is unavailable. Check /admin/operations as guest, candidate and admin. Verify contact intake, status changes and published notifications.
5. Run npm test, npm run lint, npm run build and the smoke and Playwright suites with CAREERSPHERE_BASE_URL and E2E_BASE_URL set to http://localhost:3001. Use dedicated local credentials only.

## Coverage limits

No production restore, paid API, real employer submission, live email or SMS, global CMS, cross-browser certification, full accessibility assessment, or exhaustive route and performance regression is implied. Review the local migration, authorizations, provider terms, expected retention and the remaining test gaps before promotion.

## Local results

- PASSED — ESLint, 19 unit tests, 10 smoke tests, seven Playwright tests with a disposable member, and a production build. Dedicated checks exercised the private job redirect and public job metadata after the last metadata change.
- FIXED — import queue failure, long ID queries, encoded snippets, double search borders, missing portfolio completion, malformed demo step handling and dynamic metadata warnings. Earlier cold runs experienced timeouts and one upstream 503. A warm run does not establish a cold-load performance target.
- PASSED — guest 401 and candidate 403 for operations, admin support and announcement writes, incomplete profile 403, duplicate 409, unconfirmed submission 400 and another member's application 404. Jobs had no page-width overflow at 390, 768 or 1440 pixels. Operations was checked at 390 and 1440.
- NOT VERIFIED — every saved document round trip, storage upload and deletion, all account lifecycle scenarios, full admin settings persistence, scheduled queue drainage, all routes across all browsers and hosted environments.
- NOT CONFIGURED — opt-in employer boards and paid partner feeds.
