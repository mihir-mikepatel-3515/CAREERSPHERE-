# Local job import and verification

The worktree is careersphere-codex on codex/testing. The only import destination was localhost on port 3001 with disposable local Supabase. No hosted scheduler was enabled. No employer applications were submitted.

## Inventory

| Feed | Added rows | Active source records |
|---|---:|---:|
| Jobicy | 544 | 1,493 |
| Himalayas | 1,752 | 2,574 |
| RemoteJobs.org | 181 | 181 |
| We Work Remotely | 532 | 532 |
| Swedish JobSearch | 0 | 1,879 |
| Arbeitnow | 0 | 300 |
| Remote OK | 0 | 99 |
| Remotive | 0 | 13 |

7,071 distinct HTTPS URLs yielded 7,005 searchable groups. There were 4,045 groups before this run. Grouping uses title, employer and location with a few country aliases and provider-specific time zone suffixes normalized. The local refresh recalculated keys only for imported rows and a repeat pass changed none. No rows were deleted. Separate cities and countries are retained. Different spellings or scopes can escape matching. Distinct vacancies can share a key. These counts do not certify that every employer is still hiring.

[RemoteJobs.org](https://remotejobs.org/developers/api) provides delayed public results. Preserve attribution and application links. The adapter waits 40 seconds between successful pages, skips unrepresentable job types and skips distinct application destinations until those can be stored separately. [We Work Remotely](https://weworkremotely.com/remote-job-rss-feed) now includes its worldwide RSS feed alongside category feeds. Use listing-specific links, publication dates and expiry dates. 21 records had publication dates more than 30 days old but future expiry dates when checked.

[Jobicy](https://jobicy.com/jobs-rss-feed) reached the end of this traversal. [Himalayas](https://himalayas.app/api) and RemoteJobs.org have pending positions. Continue with Next batch under /admin/jobs/sync while the isolated database is active. The 10 million goal has not been reached or load-tested. No external provider totals are added to search counts.

## Local checks and recovery

The source checks exercised five filters and detail links. The local workflow checked candidate application preparation, tracking and account isolation. The Next.js development server also emitted an instant-navigation validation diagnostic for the guarded candidate job detail segment. The browser workflow passed. Instant navigation remains unverified.

The pre-import private Mac backup is CareerSphere_Backup_2026-12-22_09-40-15 under the user's CareerSphere-Backups directory. Verify SHA256 in that folder before restoring. Extract worktree.tgz into a new private directory and use history.bundle to recover Git history. The worktree already includes uncommitted edits. Do not apply changes.patch twice. Restore local.dump with pg_restore only into a fresh compatible isolated Supabase database, and extract storage.tgz to its matching storage volume while offline. Keep credentials out of Git. Archive and database dump readability were verified. Full restore was not exercised.
