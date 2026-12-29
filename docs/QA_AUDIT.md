# CareerSphere route audit

61 pages and 62 route handlers. Chrome, port 3000, isolated guest, member and admin sessions with disposable local Supabase.

Screening covers 1440, 768 and 390 px in light and dark, body text/error patterns, root overflow, one Tab, visible control inventory and selected non-destructive clicks. Screens are DOM samples. No pixel comparison. Counts do not certify controls, data persistence, identity or full user journeys. A redirect can be intentional. HTTP errors include negative probes and delayed responses from the preceding page. Negative probes use malformed and absent identifiers. “msg” means a matching error phrase. ? requires review. See qa/final for machine results.

|Route|Baseline|Retry|Regression|Visible controls (baseline or retry)|Clicks sampled across runs|
|---|---|---|---|---|---|
|/|6/6 screened|NOT TESTED|6/6 screened|57|Pause, Play|
|/about|6/6 screened|NOT TESTED|6/6 screened|26|—|
|/admin|6/6 redirect|6/6 redirect|6/6 redirect|26|—|
|/admin/categories|6/6 screened|NOT TESTED|6/6 screened|13|—|
|/admin/content|6/6 screened|NOT TESTED|6/6 screened|11|Templates|
|/admin/dashboard|6/6 screened|NOT TESTED|6/6 screened|18|—|
|/admin/jobs|6/6 screened|NOT TESTED|6/6 screened|20|Next|
|/admin/jobs/[jobId]/edit|6/6 HTTP 400, negatives 200?,200?, guest 307|NOT TESTED|6/6 HTTP 400, negatives 200 msg,200 msg, guest 307|11|—|
|/admin/jobs/new|0/6 BLOCKED TimeoutError, HTTP 401|6/6 screened|6/6 screened|25|—|
|/admin/jobs/reports|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|13|—|
|/admin/jobs/sync|6/6 screened|6/6 screened|6/6 screened|36|—|
|/admin/login|6/6 screened|NOT TESTED|6/6 screened|7|Show password|
|/admin/operations|6/6 HTTP 503|6/6 screened|6/6 screened|18|—|
|/admin/settings|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|71|—|
|/admin/users|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|64|Next|
|/admin/users/[userId]|6/6 HTTP 400,401,404, negatives 200?,200?, guest 307|NOT TESTED|6/6 HTTP 400,404, negatives 200 msg,200 msg, guest 307|11|—|
|/candidate/ai-chat|6/6 screened|6/6 redirect|6/6 redirect|37|—|
|/candidate/applications|6/6 screened|6/6 screened|6/6 screened|40|—|
|/candidate/applications/[applicationId]|6/6 negatives 200?,200?, guest 307|6/6 HTTP 404, negatives 200 msg,200 msg, guest 307|6/6 HTTP 404, negatives 200 msg,200 msg, guest 307|33|—|
|/candidate/ats|6/6 screened|6/6 redirect|6/6 redirect|312|—|
|/candidate/career-development|6/6 screened|6/6 screened|6/6 screened|34|—|
|/candidate/cover-letters|6/6 screened|6/6 screened|6/6 screened|15|—|
|/candidate/cv|6/6 screened|6/6 redirect|6/6 redirect|66|—|
|/candidate/dashboard|6/6 screened|6/6 screened|6/6 screened|37|—|
|/candidate/documents|6/6 screened|6/6 screened|6/6 screened|38|—|
|/candidate/interview|0/6 BLOCKED TimeoutError, HTTP 504|6/6 screened|6/6 screened|31|—|
|/candidate/jobs|6/6 screened|6/6 screened|6/6 screened|177|All Jobs, View details|
|/candidate/jobs/[jobId]|6/6 negatives 200?,200?, guest 307|6/6 negatives 200 msg,200 msg, guest 307|6/6 negatives 200 msg,200 msg, guest 307|35|—|
|/candidate/jobs/[jobId]/apply|0/6 BLOCKED TimeoutError, guest 307|6/6 negatives 200 msg,200 msg, guest 307|6/6 negatives 200 msg,200 msg, guest 307|36|—|
|/candidate/jobs/preferences|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|28|—|
|/candidate/notifications|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|24|—|
|/candidate/portfolio|6/6 screened|6/6 screened|6/6 screened|97|Preview|
|/candidate/profile|6/6 HTTP 401|6/6 screened|6/6 screened|43|Expand, Preview|
|/candidate/resume|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|312|—|
|/candidate/saved-jobs|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|24|—|
|/candidate/saved-searches|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|21|—|
|/candidate/settings|6/6 HTTP 401,504|6/6 screened|6/6 screened|36|—|
|/contact|6/6 screened|NOT TESTED|6/6 screened|33|—|
|/cover-letter-examples|6/6 screened|NOT TESTED|6/6 screened|27|—|
|/document-print|6/6 screened|6/6 screened|6/6 screened|1|—|
|/faq|6/6 screened|NOT TESTED|6/6 screened|26|—|
|/forgot-password|6/6 screened|NOT TESTED|6/6 screened|21|—|
|/help|6/6 screened|NOT TESTED|6/6 screened|27|—|
|/jobs|6/6 screened|NOT TESTED|6/6 screened|8|All Jobs, View details|
|/jobs/[jobId]|6/6 BLOCKED TimeoutError, negatives 200 msg|6/6 negatives 200 msg,200 msg|6/6 negatives 200 msg,200 msg|36|—|
|/login|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|26|—|
|/p/[slug]|6/6 negatives 200?,200?|6/6 negatives 200 msg,200 msg|6/6 negatives 200 msg,200 msg|1|—|
|/portfolio/[slug]|6/6 BLOCKED TimeoutError|6/6 negatives 200 msg,200 msg|6/6 negatives 200 msg,200 msg|1|—|
|/privacy|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|25|—|
|/register|6/6 screened|NOT TESTED|6/6 screened|31|—|
|/reset-password|6/6 screened|NOT TESTED|6/6 screened|20|—|
|/resources|6/6 screened|NOT TESTED|6/6 screened|40|—|
|/resume-examples|6/6 screened|NOT TESTED|6/6 redirect|8|—|
|/resume-examples/[slug]|0/6 BLOCKED TimeoutError|6/6 negatives 200 msg,200 msg|6/6 negatives 200 msg,200 msg|28|—|
|/resume/[slug]|0/6 BLOCKED TimeoutError|6/6 negatives 200 msg,200 msg|6/6 negatives 200 msg,200 msg|19|—|
|/signin|0/6 BLOCKED TimeoutError|6/6 screened|6/6 screened|26|—|
|/signup|6/6 screened|NOT TESTED|6/6 screened|38|—|
|/templates|6/6 screened|NOT TESTED|6/6 screened|325|—|
|/templates/[templateId]|6/6 negatives 200?,200?|NOT TESTED|6/6 negatives 200?,200?|28|—|
|/terms|6/6 screened|NOT TESTED|6/6 screened|24|—|
|/verify-email|6/6 screened|NOT TESTED|6/6 screened|29|—|

## Handler inventory

Discovery only. See QA_PROGRESS.md for functional coverage.

- /api/admin/categories
- /api/admin/content
- /api/admin/dashboard
- /api/admin/job-reports
- /api/admin/job-sync
- /api/admin/jobs
- /api/admin/jobs/import-local
- /api/admin/operations
- /api/admin/settings
- /api/admin/users
- /api/admin/users/[userId]
- /api/ai/credentials
- /api/ai/generate
- /api/ai/models
- /api/ai/preferences
- /api/ai/providers
- /api/ai/test
- /api/ai/usage
- /api/auth/account
- /api/auth/change-password
- /api/auth/export
- /api/auth/export-email
- /api/auth/forgot-password
- /api/auth/import-data
- /api/auth/login
- /api/auth/logout
- /api/auth/me
- /api/auth/register
- /api/auth/resend-verification
- /api/auth/reset-password
- /api/auth/sync
- /api/auth/verify-email
- /api/contact
- /api/contact/settings
- /api/cron/job-alerts
- /api/cron/sync-jobs
- /api/documents/pdf
- /api/job-alerts
- /api/job-alerts/[searchId]
- /api/job-alerts/unsubscribe
- /api/job-board
- /api/jobs
- /api/jobs/[jobId]
- /api/jobs/[jobId]/report
- /api/jobs/activity
- /api/jobs/applications
- /api/jobs/applications/[applicationId]
- /api/jobs/applications/[applicationId]/resume
- /api/jobs/applications/import-local
- /api/jobs/applications/upload
- /api/jobs/location
- /api/jobs/saved
- /api/jobs/saved/import-local
- /api/jobs/suggest
- /api/portfolio
- /api/profile/extract
- /api/profile/photo
- /api/resume/assist
- /api/updates
- /api/user-data
- /auth/callback
- /auth/confirm

## Shared code inventory

- src/app/focus — Builder, CoverLetterSheet, DashboardChat, DataApprovalModal, DocumentJobs, DownloadPdf, Gallery, Guidance, HeroDemo, LivePreview, PortfolioCarousel, PortfolioHeroDemo, ProposalCard, StudioPaper, StudioTools, TemplateCarousel, TemplatePreviewModal, Workflow, Workspace, galleryData
- src/app/components/ui — PageShell
- src/app/components/home — CategoriesSection, FeaturedJobs, FeaturesSection, HeroProductShowcase, HeroSection, HomeShowcase, HowItWorks, JobSearch, SingleScreenHome
- src/app/components/auth — AuthShell, MemberGuard, MembershipForm, Phone, Verification
- src/app/components/layout — CandidateIdentity, CookieConsent, Footer, GlobalSearch, Navbar, SiteChrome
- src/app/components/resume — DeferredPreview, EnhancvShared, EnhancvSingleColumnLayouts, EnhancvTwoColumnLayouts, PrintResumeButton, ResumeDocumentView, resumeDataNormalizer
- src/app/components/admin — AIHubPanel, AdminHeader, AdminShell, AdminSidebar, AdminStats
- src/app/components/dashboard — CandidateShell, CandidateSidebar, DashboardHeader, ProfileProgress, ProfileUnlockStatus, StatsCard, navigation, useWorkspaceNotifications
- src/app/components/common — Button, ConfirmDialog, EmptyState, Input, Loader, Modal, MotionPrimitives, RoyalLoader, ThemeToggle
- src/app/components/profile — AIProfileAssistant, AdditionalProfileForms, CareerGapsTransitionsForm, CertificationsForm, DocumentUpload, EducationForm, IndustryExperienceForm, InternshipsTrainingForm, ManagementLeadershipForm, MasterProfileWizard, PersonalInformationForm, ProfessionalHeadlineForm, ProfessionalSummaryForm, ProfessionalSummaryStep, ProfileAllSectionsView, ProfileInputMethods, ProfileReviewPanel, ProjectsForm, SkillsForm, SoftSkillsForm, TechnicalSkillsForm, WorkExperienceForm
- src/app/components/ai — AIProviderPicker, AIProviderSelector, GenerationStatus, TextPolish, memberRequest
- src/app/components/applications — ApplicationCard, ApplicationDetailsPage, ApplicationStatus, ApplicationsPage
- src/app/components/portfolio — PortfolioEditor, PortfolioPreview, PortfolioPreviewCard, PortfolioTemplates, PublicPortfolioClient
- src/app/components/jobs — AggregatedJobBoard, ImportJobBox, JobAutocompleteInput, JobCard, JobDetails, JobFilters, JobFinder, JobReturn, JobSearchBar, JobTailoringPanel, ProfileCompletionGate, SavedJobsPage, SavedSearchesPage, SmartApplyModal
- src/app/components/onboarding — GuidedTour, OnboardingWizard
- src/app/components/wishlist — WishlistHeartButton

## Follow-up checks after the sweep
- Chrome verified three portfolio preview dialogs after hovering their cards. Desktop, tablet and mobile controls and closing passed in each. The help-page keyboard focus probe and three links passed on a settled page.
- Public template URLs originally displayed the first design on a bad ID. Both missing and malformed retests showed a not-found state. Legacy alias and academic CV links passed.
- The public header dark gradient passed on all 8 affected pages across 3 widths. Mobile interview and career path buttons now use light text over dark backgrounds, switch selected states and clear stale feedback.
- Job-search links, region reset, radius, manual city, keyboard job detail and Escape passed after the link repair. No external application was submitted.
- Machine-readable baseline, retry and regression samples are in qa/final. See BUG_TRACKER.md and docs/DEVELOPMENT_PROGRESS.md for limits and workflow evidence.
