# CareerSphere Job Finder verification

Local commit `f9f507f` on `codex/testing`. The checks used the currently open project with its pre-existing local edits. The isolated commit was not built in a separate checkout. The pre-edit project archive contains tracked and untracked non-ignored files at `/Users/mihirpatel/CareerSphere_Backups/CareerSphere-20261228-090754.tar.gz`. It is a source backup only.

## Findings

The local catalog returned successful API responses but no genuine Gujarat supply. The earlier region query depended on literal location text, then applied experience, sector, radius and other filters after limiting the results. This could hide relevant listings. Some town names were also converted to district headquarters, and two duplicate navigation bars appeared. A prior heart and bookmark used different stores. Smart Apply could report progress after an unsuccessful API response.

## Local inventory and sources

The SmartRecruiters public posting endpoints returned 94 employer listings on the first import and 94 updates on the next. The catalog groups matching titles at the same employer and location into 85 Gujarat entries. Employer-level groups were AECOM 25, Bosch Group 23, AccorHotel 15, Sika AG 10, NielsenIQ 9, Eurofins 2 and SGS 1. Separate vacancies with identical titles may be grouped. A local query as anon counted 20,540 active dedupe keys, 597 classified as India including Gujarat and 19,943 other or unclassified. These are database status counts. Individual worldwide links were not independently revalidated.

The pre-existing index also had Greenhouse, Ashby, Lever, Himalayas, JobTech, Jobicy, Arbeitnow, We Work Remotely, RemoteJobs, Remote OK and Remotive rows. These feeds were not all resynchronized. The local schedule runs while the daily process and local database are available. It can be restarted with `node --env-file=.env.local scripts/daily-gujarat.mjs`. A future scheduled run has not yet been observed. No paid services, production credentials, hosted database changes or deployment were used.

## Verification

- Local migrations added the invoker search function, active-job indexes, optional worksite coordinates, listing details, recruitment metadata and a preparation stage. RLS was enabled for jobs, saved jobs, applications and packages. Guest saved-jobs access returned 401. Cross-user ownership was not exhaustively tested.
- Visible Chrome on localhost port 3000 checked Gujarat defaults, pagination, mobile details, manual Ahmedabad selection, categories, regional scopes, filter changes, sort changes, radius options, denied and timed-out location, and an intercepted 503. The browser used controlled geolocation coordinates. Approximate distances are to city centers when exact pins are absent. The public geocoder receives rounded coordinates on explicit request. Unknown locations remain searchable outside nearby mode.
- Checked light/dark presentation and widths of 1440, 1280, 1024, 768, 390 and 320 pixels. No body-width overflow appeared in that sweep. See the accompanying PNG files.
- Saved job persisted through sign-out and sign-in. Verified library visibility, removal, tracker preparation and a Ready to Apply update across reload. Uploaded a synthetic PDF, observed a signed download redirect, opened the resume, CV and cover letter editors and returned to Smart Apply. Intercepted external navigation to prevent real submission. The application remained started with an empty submission timestamp.
- All 43 unit tests passed. The Gujarat Playwright regression passed. Lint produced zero errors and eight existing image warnings in PortfolioPreview.js. Production build passed with a built-in copy fallback warning.
- Remaining limitations include no imported government notices to verify against a real portal, partial geographic coverage, URL import limited to indexed listings or manually pasted details, no inline Word preview, and incomplete verification of individual third-party links, existing document/portfolio combinations, edits, downloads, and all filter combinations. External listings require manual submission. No 100,000-job or regional mix target was achieved.

## Committed files

- e2e/job-discovery.spec.js
- scripts/daily-gujarat.mjs
- scripts/sync-gujarat.mjs
- src/app/api/job-board/route.js
- src/app/api/jobs/applications/[applicationId]/route.js
- src/app/api/jobs/applications/route.js
- src/app/api/jobs/location/route.js
- src/app/api/jobs/saved/route.js
- src/app/candidate/cover-letters/CoverLettersClientPage.js
- src/app/candidate/documents/DocumentsLibrary.module.css
- src/app/candidate/documents/DocumentsLibraryClient.js
- src/app/candidate/documents/page.js
- src/app/candidate/jobs/page.js
- src/app/components/applications/ApplicationsPage.js
- src/app/components/jobs/AggregatedJobBoard.js
- src/app/components/jobs/AggregatedJobBoard.module.css
- src/app/components/jobs/JobReturn.js
- src/app/components/jobs/SmartApplyModal.js
- src/app/components/jobs/SmartApplyModal.module.css
- src/app/components/wishlist/WishlistHeartButton.js
- src/app/components/wishlist/WishlistHeartButton.module.css
- src/app/focus/Builder.js
- src/app/focus/Focus.module.css
- src/app/focus/Workspace.js
- src/data/portfolioPreviewSample.js
- src/data/portfolioTemplates.js
- src/data/resumeTemplates.js
- src/data/templateSamples.js
- src/lib/jobs/gujarat-locations.mjs
- src/lib/jobs/providers/government.ts
- src/lib/jobs/providers/index.ts
- src/lib/jobs/providers/smartrecruiters.mjs
- src/lib/jobs/public.js
- src/lib/jobs/search-core.mjs
- src/lib/jobs/suggestion-taxonomy.mjs
- src/lib/jobs/sync-core.mjs
- src/services/wishlistService.js
- supabase/migrations/20261228040000_job_discovery.sql
- supabase/migrations/20261228041000_job_context.sql
- tests/job-discovery.test.mjs
