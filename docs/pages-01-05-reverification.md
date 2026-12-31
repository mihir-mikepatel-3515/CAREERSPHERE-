# Pages 01–05 independent reverification

Baseline `8d9b94f` on `codex/testing`. Isolated localhost:3001 and disposable local Supabase. Test identities and uploaded synthetic images were scoped to the audit. The manual server was left running.

## Verification matrix

A **NOT TESTED** cell indicates incomplete coverage for that page and category even when some checks passed. **FIXED** identifies a defect reproduced or identified in the active code path and covered by the listed retests.

| Category | 01 Landing | 02 Sign In | 03 Registration | 04 Dashboard | 05 Master Profile |
|---|---|---|---|---|---|
| 1. Functionality | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| 2. UI and layout | PASS | PASS | NOT TESTED | NOT TESTED | NOT TESTED |
| 3. CSS and motion | PASS | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| 4. Responsive overflow | PASS | PASS | PASS | PASS | PASS |
| 5. Frontend and rendering | PASS | PASS | PASS | FIXED | FIXED |
| 6. APIs and errors | PASS | NOT TESTED | FIXED | NOT TESTED | FIXED |
| 7. Supabase and persistence | PASS | PASS | PASS | NOT TESTED | FAIL |
| 8. Admin and settings | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 9. Auth and isolation | PASS | NOT TESTED | NOT TESTED | NOT TESTED | FAIL |
| 10. Routing | PASS | PASS | PASS | NOT TESTED | NOT TESTED |
| 11. Performance and caching | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| 12. AI and providers | NOT TESTED | N/A | N/A | NOT TESTED | NOT TESTED |
| 13. Accessibility | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| 14. Metadata | PASS | PASS | PASS | PASS | PASS |
| 15. Browser rendering | PASS | PASS | PASS | PASS | PASS |
| 16. Edge and error states | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| 17. Code and production build | PASS | PASS | PASS | PASS | PASS |
| 18. Remaining workflow gaps | PASS | NOT TESTED | FIXED | NOT TESTED | FAIL |

## Page 01 — Landing

- Chrome reran the header, mobile navigation, theme, cookie preferences, walkthrough, portfolio and resume previews, FAQ, and contact checks. Public metadata and Open Graph are present. The landing suite intercepts selected failure responses for UI regression coverage only.
- Independent live admin run published synthetic hero text, notice, FAQ, footer, link, template visibility and speech policy. The draft stayed private, a stale version returned 409, and the active copy was restored. Guest admin requests returned 401.
- A real contact form submission returned 201. The administrator found it through the support inbox, then resolved it and saved a private note. Four invalid payloads returned 400 and the sixth request returned 429 with Retry-After. The synthetic ticket, operation log, and three audit revisions were removed after restoration.
- Live transcription, a full assistive-technology pass and synthetic-to-field performance comparisons remain unverified. No provided testimonial content to test.
- **Readiness:** Core landing workflows verified.

## Page 02 — Sign In

- Real email and username sign-ins, cookie-backed refresh, logout and sign-in again worked on disposable local accounts. The sign-in suite verified validation, visibility and links. A local session cookie used SameSite Lax. Local HTTP did not set Secure.
- A suspended account returned 403. A member account was denied administrator sign-in. A traversal-style invalid next destination fell back to the candidate dashboard. Candidate pages emitted private, no-store headers. A signed-in member could not access the administrator content or users endpoints.
- Forgot Password link checked. Full password reset, login throttling, persistent-browser restart and disabled-account variants remain unverified.
- **Readiness:** Core sign-in verified with the listed coverage gaps.

## Page 03 — Registration and email confirmation

- Real Chrome registration returned 202 twice. Mailpit delivered the authored Supabase confirmation template. An independent context confirmed one account and the original browser context confirmed another. An unverified login returned 401 and a reused confirmation link was rejected.
- The default Supabase confirmation link required the original PKCE verifier cookie for code exchange. The new template routes the one-time token hash to the existing verifyOtp handler so confirmation works in a separate context. Its redirect accepts a same-origin confirmation URL and a normalized candidate path. Older signup code exchange errors now tell the user what to do if confirmation already occurred.
- Restoring the previous local email-confirmation setting leaves the template available for later activation. Any hosted Supabase project needs the confirmation template and application Site URL configured before using this flow. Hosted settings are outside this audit.
- Registration validation suite passed in the initial run. The signup bucket subsequently returned the expected 429 and was left intact. Full duplicate coverage, expired tokens, resend/cooldown, and SMS remain unverified. SMS has no configured test provider.
- **Readiness:** Local email flows verified. Hosted template activation and remaining registration scenarios are outstanding.

## Page 04 — Candidate Dashboard

- The production build's development-only loopback CSP blocked browser Supabase Auth requests. The exact local Supabase origin now works when the build is explicitly configured for loopback HTTP, including production-mode testing. The hosted HTTPS policy retains upgrade-insecure-requests.
- Actual authenticated dashboard rendering passed on all four engines. Chrome displayed 0, 15, 20, 25, 90 and 100 percent using controlled Supabase fixtures. Admin returned matching numbers. The resume collection write was forbidden below 20 and allowed at or above 20. Section weights were preserved.
- The photo UI uploaded a synthetic PNG, created a Supabase Storage object, and offered a successful PNG download. The owner-only photo endpoint returned 200 for the owner and 401 to a guest. The direct Storage URL still returned 200 to a guest. See Page 05.
- Chrome created a resume from the template preview, verified one Supabase resume, downloaded a 98,263-byte file named `Audit_Candidate_Resume.pdf` with a valid PDF signature, then deleted it and saw the empty state after refresh.
- AI provider work remains outside this audit. Complete cover letter, portfolio, saved job and application CRUD/statistics, all visible actions, and timing under load remain unverified.
- **Readiness:** Authenticated rendering and threshold verified. Dashboard-wide data workflows remain partially verified.

## Page 05 — Master Profile

- The default route uses the seven-step Builder. `ProfilePageClient.js` from `8d9b94f` is exposed through the archive mode (`?archive=1`). The audit used the default route for live edits. Chrome saved personal information through the normal wizard controls, and Supabase returned the changed record. Clearing localStorage and reloading with valid cookies recovered it. A second member's write to the owner's data key returned 403.
- The photo API now rejects unauthenticated uploads before calling the database-backed rate limiter. Regression test requires 401. Public Storage photo URLs remain readable without authentication even though the app endpoint enforces ownership. A storage privacy change needs migration of existing photo references and verification in resume, portfolio, and published exports.
- Photo management was verified from the dashboard. The normal Master Profile route did not expose the archive editor's photo controls. Advanced section-by-section editing, same-account conflict resolution, offline recovery, and downstream document propagation are incomplete.

| Implemented section or route | Result | Evidence |
|---|---|---|
| Personal information | PASS | UI edit, Save & Continue, Supabase value, reload after localStorage clear |
| Professional headline | NOT TESTED | An edit autosaved to Supabase. Full validation and cancel coverage is incomplete. |
| Professional summary | NOT TESTED | An edit autosaved to Supabase. Full edit lifecycle was not covered. |
| Work experience | NOT TESTED | Added, saved and reloaded a record with year-only start and current employment. Cancelled removal, then removed it. Multiple records and duplicate/date validation remain unverified. |
| Education | NOT TESTED | Added, saved and reloaded a year-only graduation record. Cancelled removal, then removed it. Multiple records and duplicate/date validation remain unverified. |
| Technical skills | NOT TESTED | Entered three skills and verified the stored count. Duplicate and editor validation remain unverified. |
| Projects | NOT TESTED | Added, saved, reloaded, cancelled removal and removed a record. Full field validation remains unverified. |
| Certifications, Languages, Awards | NOT TESTED | Added, persisted and removed one record per group. Full validation and edit lifecycle remain unverified. |
| Interests or training, Publication or research, Teaching or conference | NOT TESTED | Added, persisted and removed one record per group. Full validation and edit lifecycle remain unverified. |
| Professional links | NOT TESTED | Input group exists on Personal information. CRUD unverified. |
| Internships, career gaps, soft skills, industry experience, management, volunteer experience, memberships, career preferences, portfolio links, references and supporting documents | NOT TESTED | Archive or schema sections. Individual UI workflows unverified. |
| Photo | FAIL | Dashboard upload/download and persistence passed. Guest direct Storage read returned 200. Photo replace/remove/crop and downstream exports unverified. |
| Wizard | NOT TESTED | Save & Continue and direct step navigation worked. Interruptions, every step's validation, Skip and Previous require a full pass. |

**Readiness:** Core save and recovery verified. Storage confidentiality and comprehensive section and downstream testing remain open.

## Cross-page evidence

- Four engines and seven widths (320, 375, 390, 768, 1024, 1366 and 1920 px). All 20 route/engine pairs loaded the intended routes. Both private pages used a real session with cookies. No document-level horizontal overflow was observed in those measurements. This is browser rendering coverage and does not cover every action or visual state on all engines.
- The independent guest landing run resolved 24 destinations, found no broken images, and produced a 396 ms LCP sample with zero layout shift and 39 resources.
- Chrome DOMContentLoaded samples were 564 ms landing, 235 ms sign-in, 145 ms registration, 1,566 ms dashboard, and 694 ms profile. These are local navigation samples. The post-rebuild dashboard and profile rendered after successful browser Auth calls. Navigation cancellation produced aborted requests. Applied no hosted changes.
- Continuous Chrome journey reached Landing → Registration → Mailpit confirmation in a separate browser context → Sign In → Dashboard. The original run then hit the CSP defect before finishing Profile. After the fix a separate authorized account completed sign-in → Dashboard → Profile save → persistent recovery → threshold fixtures and dashboard checks → logout → username sign-in. The full sequence on a single newly registered identity after the CSP fix remains **NOT TESTED** due to the signup rate limit.
- Automated totals: 129 unit tests passed. The baseline Chrome run had 16 passes and 1 failure during the local database restart. The fixed build had 16 Chrome passes, including the corrected upload authorization check. The signup negative suite was exercised in the initial run and excluded from the final rerun because the account-creation rate bucket was full. ESLint completed with 0 errors and 3 existing image warnings. TypeScript and the 129-page production build passed.
- Reference: [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates) and [Supabase local email template configuration](https://supabase.com/docs/guides/local-development/customizing-email-templates). This pass uses the existing application and Supabase flow. No external component or repository code was imported.

## Defect-resolution follow-up from `68655da`

This section supersedes the preceding findings for the cases explicitly retested here.

| Outstanding issue | Previous | Follow-up evidence and status |
|---|---|---|
| Existing public profile photos | FAIL | **FIXED locally.** A synthetic object with the old reference format returned 200 before migration and 400 from the same public URL afterward. The bucket was made private in place. The application returned 401 to a guest, 404 to another candidate, and 200 with private, no-store caching to the owner. Both candidates were denied direct signed URL generation. |
| Profile photo workflows | NOT TESTED | **PASS for upload, preview, replacement, reload and removal.** Chrome completed those controls through the live Master Profile. The old-format reference rendered on Master Profile and Dashboard in Chrome, WebKit, Firefox and Edge. Resume and Portfolio Builder showed authorized images in Chrome. No crop control was present on the account-photo UI (**N/A**). Previously replaced objects remain private to preserve any old document references. |
| Public portfolio photos | NOT TESTED | **PASS for explicit publication.** The guest-readable snapshot contained opt-in embedded bytes. It contained no account Storage URL. |
| Password recovery | NOT TESTED | **FIXED locally.** Real Mailpit token-hash link worked in an independent Chrome context. Password change returned 200, the previous password returned 401, and the new password returned 200. Reused and expired recovery links were rejected. The recovery cookie was cleared and an old refresh token was rejected. Already-issued access tokens can survive until their configured expiry. |
| Sign-in throttling and recovery | NOT TESTED | **PASS locally.** A real disposable account hit 429 after seven invalid requests in the existing test bucket. The test honored the 345-second `Retry-After` and recovered with HTTP 200 using the correct credentials. The rate limit configuration was kept in place. |
| Signup expiry and resend | NOT TESTED | **PASS locally.** Used a 35-second test-token lifetime and a five-second resend cooldown without changing route rate limits. Immediate resend returned 400. An invalid and then expired token were rejected, a fresh mail arrived after resend, and reuse was denied after confirmation. Chrome checked same-browser confirmation in the journey and independent-browser confirmation in the expiry run. SMS is **NOT TESTED** with no configured provider. |
| Cover letters and portfolios | NOT TESTED | **PASS for tested CRUD.** Cover letter title and target details persisted, the entry appeared in Saved Documents, and deletion survived reload. Portfolio creation, rename, deletion and reload agreed with Supabase. Exhaustive document actions and cover letter/portfolio statistics wherever exposed remain **NOT TESTED**. |
| Saved jobs and applications | NOT TESTED | **PASS for tested UI and counts.** A synthetic job was saved and removed after refresh with a matching Supabase row count. A synthetic manual application appeared as one completed on Dashboard, persisted an Interview update and disappeared after deletion. |
| Microphone | NOT TESTED | **PASS for permission checks.** Actual Chrome denied microphone access and announced the denial. An isolated granted context opened and immediately stopped a real audio stream. A spoken transcript and the device-unavailable case remain **NOT TESTED**. |
| Stale profile edits | NOT TESTED | **FIXED for the default browser editor.** The baseline let a second browser context overwrite a newer headline while editing a city. The conditional Supabase row revision rejected the same write with 409. The newer cloud headline and city stayed intact, and the unsynced edit remained available locally after reload. A separate edit made offline synced after reconnection. The archive editor and manual conflict reconciliation remain outside this verification. |

### Follow-up verification and remaining scope

- **Page 01:** Granted and denied microphone permissions worked in Chrome. Real spoken transcription and the device-unavailable state remain **NOT TESTED**. The user will check spoken transcription manually.
- **Pages 02 and 03:** Local Mailpit sign-up and recovery checks passed as recorded above. SMS remains **NOT TESTED**. The existing registration validation spec passed in the 17-test run. A final rerun returned 429 instead of the expected invalid-input 400 while the signup bucket was full, giving 15 passes and 1 blocked case in that run.
- **Page 04:** After reproducing an intermittent application edit that stayed in the local mirror, the tracker now loads authoritative Supabase IDs before enabling edits. The rebuilt Chrome run verified an Interview PATCH returned 200, the database status survived refresh, and Dashboard changed from one completed application to zero after deletion. Resume PDF and persistence, cover letter and portfolio CRUD, and saved-job add/remove have separate live evidence. Exhaustive cross-account collection coverage remains **NOT TESTED**.
- **Page 05:** Additional Chrome checks verified add/edit/multiple rows/reload/cancel removal/remove for Work Experience, Education and Projects. Professional links passed add/edit/reload/clear. Wizard Next, Skip, Previous and direct step navigation passed. Six additional groups passed add/save/remove. Complete date and duplicate validation, every archive field, and downstream field-by-field propagation remain **NOT TESTED**.
- **Continuous journey:** One candidate completed a real Mailpit signup, sign-in, Master Profile and private photo save, feature unlock at 25%, Dashboard and Admin agreement, resume creation, a valid 46,309-byte `Journey_Candidate_Resume.pdf`, logout through the authenticated endpoint, sign-in and localStorage recovery. This ran on the photo, recovery and profile-revision build. The subsequent build with the application tracker fix passed application CRUD, but its fresh journey attempt stopped at signup HTTP 429.
- **Local handoff:** `d90792c` contains photo privacy and profile revisions, `5763c2b` contains recovery, and `88f6772` contains the application tracker fix. Follow-up unit tests passed 131/131, TypeScript and production build passed, and ESLint reported zero errors and three existing portfolio image warnings. Disposable fixtures in the verified runs were cleaned. The repository has its normal email confirmation, OTP lifetime and resend settings. The stopped local database runtime could not be rechecked at handoff.

### Hosted configuration for a future approved rollout

- Apply the private-photo and profile-revision migrations with the matching application build. The photo migration changes bucket visibility and policies in place, and requires no row or object-key rewrites. Previously fetched public copies cannot be recalled. Review cache invalidation and whether historical signed URLs exist as part of a hosted rollout.
- Set Supabase Auth **Site URL** to the canonical application HTTPS origin without a trailing slash. Allow the application's `/auth/confirm` redirect URLs for signup and recovery, including the app-generated `flow=signup&next=...` and `type=recovery&next=/reset-password` destinations. Keep email confirmation enabled and configured through the project's authorized mail delivery.
- In Auth email templates, use [Confirm signup](../supabase/templates/confirmation.html) and [Reset password](../supabase/templates/recovery.html) verbatim. The former sends `TokenHash` with `type=signup` and a URL-escaped `RedirectTo`. The latter sends `TokenHash` with `type=recovery`. Both point to `{{ .SiteURL }}/auth/confirm`. The callback verifies the token using Supabase. The local test lifetimes and resend intervals are for disposable verification only.
