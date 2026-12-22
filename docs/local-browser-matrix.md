# Local browser verification

The target was localhost on port 3001 with the disposable Supabase instance. These checks used the current worktree, including existing uncommitted changes. No hosted sync, remote deployment or employer submission was tested.

## Results

Chrome 159, Playwright Firefox 162 and Playwright WebKit 27.2 each passed seven critical scenarios. WebKit initially lost the entered email before sign-in and showed a validation error without making a login request. The sign-in form now reads submitted credentials from the browser. All 21 scenarios passed on rerun. WebKit is engine coverage and does not establish device-specific Safari behavior.

The independent route scan before the form fix covered 14 routes at 1440, 768 and 390 pixels per engine. All 126 visits returned 200 at the requested path with no observed page exceptions, server 5xx responses or document overflow. The test uses synthetic sessions in memory. The route scan does not exercise every control. Navigation timings include development compilation and differences in cache warmth. The engines ran in sequence, so these are not browser rankings.

| Engine | Visits | Median TTFB (ms) | Median DOMContentLoaded (ms) | p95 DOMContentLoaded (ms) |
|---|---:|---:|---:|---:|
| Chrome | 42 | 63 | 104.5 | 426 |
| Firefox | 42 | 59 | 109 | 173 |
| WebKit | 42 | 60 | 92.5 | 190 |

A separate warm HTTP test after the form fix measured 12 reads per endpoint at each concurrency. All 96 returned nonempty HTTP 200 responses. Times include response body download. This is a limited local concurrency check, not a production capacity estimate.

| Route | Serial median (ms) | Three concurrent median (ms) | Maximum across both (ms) |
|---|---:|---:|---:|
| / | 81 | 108 | 210 |
| /jobs | 47.5 | 132.5 | 162 |
| /templates | 73 | 158.5 | 254 |
| /api/job-board | 22 | 33 | 43 |

## Reproduce

Use Chrome and Playwright's Firefox and WebKit binaries, the local server and local-only demo authentication. Allow the login rate window to reset between repeated runs.

```sh
node --env-file=.env.local scripts/verify-local.mjs --matrix
node --env-file=.env.local scripts/verify-local.mjs --engines
node scripts/local-timing.mjs
```
