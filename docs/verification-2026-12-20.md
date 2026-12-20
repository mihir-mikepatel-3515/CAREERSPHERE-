# Local verification, 20 December 2026

Testing used the shared codex/testing worktree with its existing uncommitted Antigravity edits. The manual checkout, hosted database and Vercel environment were excluded. Tests ran on port 3001 against the dedicated Colima stack. No changes were pushed, merged, or deployed.

## Website

- Passed the public Chrome sweep on /, /jobs, /contact, /register, /login, /admin/login, /templates, /resources, /privacy, /terms, /about, /resume-examples and /cover-letter-examples. Each returned HTTP 200. No document overflow at 390, 768 and 1440 pixels. This is a layout check, not visual certification of every widget.
- Fixed decorative sample headings in the landing page and template gallery. Chrome exposed one primary heading on each after the fix. Printed documents were unchanged.
- Guest admin login emitted three unauthenticated /api/auth/me responses (401). No credentials were supplied. A repeated sign-in test triggered the existing 429 limit, then passed after expiry without changing the limit.
- A local synthetic PDF was uploaded into a disposable account. Account deletion invalidated its session and left the storage folder empty. This checks lifecycle and cleanup, not document rendering.

## Administration

- Contact settings now publish to the contact page using a server-only database table. Settings are limited to the public name, support address and introductory copy. The previous local test confirmed an independent browser received the update. This is not a full website CMS.
- Member pagination, synced document totals and admin job search were added. Member search filters the current page, while job search covers the index. Admin pages receive the authorized session from the server and continue checking access. Mobile navigation identifies one active link, closes on Escape and returns focus to the toggle.
- Passed role restrictions, activity counts, admin mobile keyboard checks and job pagination. The demo account cannot be manually confirmed as a real email address.

## Jobs and documents

- The local database contained 452 raw job rows from four imported providers after synchronization. Public search totals vary after expiry and deduplication. Live feeds are independent. Two authorized local cron invocations for Himalayas inserted 20 then updated 20 with no new duplicates on the replay. The queue drained and the unauthorized endpoint returned 401. Reviewed [Himalayas API terms](https://himalayas.app/terms) for attribution and handoff. No hosted scheduler was enabled or tested.
- Fixed a race where cover-letter editing could start on an unrelated draft. Tested the saved CV summary, separate targeted résumé and edited letter, including synced account activity.
- Browser testing verified the handoff was absent before saving, the saved status was started, and the employer URL matched the persisted listing. No external submission was made. The test also checked the portfolio link, follow-up date, letter and résumé references, second revision and tracker display.
- Migration 20261220170000 adds owner-readable package versions. Each stores document references, letter text, links and a timestamp. It does not duplicate résumé files or retroactively reconstruct older drafts. A rolled-back SQL test confirmed two revisions after a document change, no extra revisions for a note or identical selection, no direct writes and zero rows for another account.
- Both 20261219062000 and 20261220170000 are local only. Review and approve migrations separately before integrating them elsewhere.

## Reproduction

Use the Codex checkout, local Supabase, isolated development credentials and Chrome. Keep the two suites sequential on an 8 GB Mac. The local verifier creates and removes its own disposable accounts. Avoid running it repeatedly in the login rate-limit window.

```sh
npm run lint
npm test
CAREERSPHERE_BASE_URL=http://localhost:3001 npm run test:smoke
node --env-file=.env.local scripts/verify-local.mjs --suite
npm run build
```

The local queue test used a process-scoped cron secret. The scheduler and local script require the same server-side secret. Never commit the secret. For a scoped run, use `node scripts/sync-jobs.mjs himalayas` with local configuration and an empty queue.

## Open coverage

No live employer applications, provider contracts, real OTP delivery, hosted scheduler, production restore, hosting capacity validation, full CMS or billing workflows were tested. Full browser and accessibility coverage of every interaction, heavy-load performance, and verification of an isolated clean checkout remain open. The local test suite does not certify production readiness.
