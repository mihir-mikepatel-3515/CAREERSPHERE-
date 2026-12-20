# CareerSphere local website, admin and jobs verification

The test target was the Codex worktree on port 3001 with local Supabase. All accounts and uploads used for automated verification were disposable. The working tree also contained independent changes that are excluded from this commit. Repeat the tests after integration.

## Website content

Open `/admin/content` as an administrator. Select a section to edit the hero, notices, descriptions, products, highlights, FAQs, support or grouped footer and social links. Contact settings remain under `/admin/settings`. The preview shows the current section. Save draft keeps changes private. Publish confirms the entire document. Restore loads a copy and requires a separate save or publish. Copy unsaved work before reloading after a conflict. The editor lists up to 40 recent versions and the built-in original.

A local administrator and separate guest browser verified private draft visibility, preview, publication of a changed heading and announcement, restoration and republication. Original public content was restored. Invalid markup and JavaScript links returned 400, stale writes returned 409, guest access returned 401 and member access returned 403. Anonymous SELECT, member INSERT and member RPC execution grants were absent. The local migration adds version storage and atomic audit logging. No remote migration was run.

## Portal and browser tests

The local index contained 452 raw records at inspection. Public totals depend on expiry and deduplication. Chrome verified search, pagination, preparation, handoff URLs, history and account isolation. The member activity endpoint replaces two reads on the board and details page with one private request and parallel database queries. No employer received an application.

The integration suite checked administrator restrictions, mobile menu keyboard focus, document persistence, account and storage cleanup and session invalidation. Seven Playwright tests, ten HTTP smoke tests and nineteen unit tests passed. The browser audit uses Chrome with separate guest, member and admin contexts, checks the requested path, tests the final template thumbnail on scroll and runs axe WCAG 2.0 and 2.1 A/AA tags. No detected violations, page exceptions or horizontal document overflow on the final matrix. Automated tests cannot establish full accessibility conformance. Manual screen reader, cross-browser and production load checks remain outside these results.

## Performance

Uncompressed local HTML decreased from 110,352 to 70,972 bytes on the homepage and from 154,356 to 76,801 bytes on the template gallery. Jobs stayed at 41,017 bytes. Decorative thumbnails now load near the viewport. Editors and print output retain immediate rendering.

One navigation per route and width in development Chrome. Desktop used light mode and mobile used dark mode during axe checks. Theme was applied after navigation. Timings include development compilation, session gates and cache effects. First paint can precede data readiness. All values are milliseconds. No production speedup is inferred.

- TTFB median 83, p95 157 across 50 samples.
- DOM median 139, p95 246 across 50 samples.
- FCP median 142, p95 284 across 50 samples.

| Route | Width | HTTP | TTFB | DOMContentLoaded | First contentful paint |
|---|---:|---:|---:|---:|---:|
| / | 1440 | 200 | 155 | 343 | 472 |
| / | 390 | 200 | 121 | 178 | 188 |
| /jobs | 1440 | 200 | 103 | 140 | 204 |
| /jobs | 390 | 200 | 65 | 100 | 112 |
| /candidate/dashboard | 1440 | 200 | 110 | 199 | 224 |
| /candidate/dashboard | 390 | 200 | 83 | 103 | 112 |
| /candidate/jobs | 1440 | 200 | 72 | 90 | 108 |
| /candidate/jobs | 390 | 200 | 68 | 82 | 92 |
| /admin/dashboard | 1440 | 200 | 84 | 225 | 260 |
| /admin/dashboard | 390 | 200 | 61 | 136 | 84 |
| /admin/jobs | 1440 | 200 | 74 | 175 | 100 |
| /admin/jobs | 390 | 200 | 67 | 143 | 88 |
| /admin/operations | 1440 | 200 | 194 | 453 | 276 |
| /admin/operations | 390 | 200 | 73 | 177 | 128 |
| /contact | 1440 | 200 | 109 | 227 | 284 |
| /contact | 390 | 200 | 79 | 115 | 140 |
| /templates | 1440 | 200 | 126 | 245 | 272 |
| /templates | 390 | 200 | 157 | 201 | 228 |
| /login | 1440 | 200 | 83 | 119 | 312 |
| /login | 390 | 200 | 88 | 123 | 132 |
| /admin/content | 1440 | 200 | 129 | 246 | 188 |
| /admin/content | 390 | 200 | 80 | 179 | 132 |
| /admin/users | 1440 | 200 | 68 | 145 | 124 |
| /admin/users | 390 | 200 | 84 | 178 | 144 |
| /admin/settings | 1440 | 200 | 77 | 153 | 100 |
| /admin/settings | 390 | 200 | 77 | 148 | 112 |
| /admin/jobs/sync | 1440 | 200 | 84 | 165 | 112 |
| /admin/jobs/sync | 390 | 200 | 83 | 148 | 104 |
| /candidate/applications | 1440 | 200 | 139 | 158 | 168 |
| /candidate/applications | 390 | 200 | 192 | 219 | 228 |
| /candidate/saved-jobs | 1440 | 200 | 100 | 120 | 132 |
| /candidate/saved-jobs | 390 | 200 | 92 | 114 | 128 |
| /candidate/profile | 1440 | 200 | 124 | 153 | 160 |
| /candidate/profile | 390 | 200 | 67 | 81 | 100 |
| /candidate/cv | 1440 | 200 | 118 | 138 | 156 |
| /candidate/cv | 390 | 200 | 72 | 102 | 152 |
| /register | 1440 | 200 | 105 | 151 | 184 |
| /register | 390 | 200 | 85 | 127 | 148 |
| /resources | 1440 | 200 | 84 | 118 | 228 |
| /resources | 390 | 200 | 73 | 106 | 140 |
| /about | 1440 | 200 | 83 | 133 | 160 |
| /about | 390 | 200 | 64 | 97 | 120 |
| /privacy | 1440 | 200 | 98 | 136 | 160 |
| /privacy | 390 | 200 | 79 | 113 | 136 |
| /terms | 1440 | 200 | 80 | 120 | 132 |
| /terms | 390 | 200 | 71 | 105 | 112 |
| /resume-examples | 1440 | 200 | 88 | 159 | 196 |
| /resume-examples | 390 | 200 | 78 | 110 | 140 |
| /cover-letter-examples | 1440 | 200 | 81 | 128 | 160 |
| /cover-letter-examples | 390 | 200 | 70 | 127 | 148 |

## Repeat independently

Use the disposable local database, local-only demo configuration and a running local app. Run each command separately to avoid memory contention. The audit writes its detailed results into the ignored .env.audit directory.

```sh
npm run lint
npm test
npm run build
CAREERSPHERE_BASE_URL=http://localhost:3001 npm run test:smoke
node --env-file=.env.local scripts/verify-local.mjs --suite
node --env-file=.env.local scripts/verify-local.mjs --audit
```
