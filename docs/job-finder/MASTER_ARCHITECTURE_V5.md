# CareerSphere — Master Architecture V5.0

Date: `2027-01-01`
Branch: `codex/testing` (baseline commit: `15419a8`)
Runtime Engine: V4 Temporary Search Index (`JOB_ENGINE_V4_ENABLED=true` locally) + Scoring Engine `v2.0.1`
Active Server: `http://localhost:3000` (single server only)

## Five Tiers & 16 Architectural Branches

> Architectural branches are modular components inside `codex/testing`, **not** separate Git branches.

### Tier 1 — Global Job Discovery
- **Branch 01: Global Job Sources** — Modular registry of 36 authorized, credential-gated, commercial, restricted, and external-search-only sources (`src/lib/jobs/discovery-engine/worker.mjs`).
- **Branch 02: Live Discovery Engine** — Continuous single-writer daemon (`scripts/run-live-discovery-worker.mjs`) with PID lock, stale-PID recovery, failure isolation, graceful shutdown, and `11/11` operational public APIs (`1,191` jobs/cycle).
- **Branch 03: Geographic Priority Engine** — Dynamic concentric priority tiers (`src/lib/jobs/discovery-engine/geo-priority.mjs`) from ANY candidate's approved profile (zero hardcoded global location).

### Tier 2 — Temporary Job Database & Processing
- **Branch 04: Temporary Raw Job Storage** — Durable atomic file-backed TTL store (`src/lib/jobs/discovery-engine/storage.mjs`, `.careersphere-temp/job-engine-store.json`, 72h TTL, temp-file + `renameSync()`, `$0.00/mo`).
- **Branch 05: Job Data Processing Engine** — Normalization, canonical URL deduplication, deterministic evidence-backed requirements extraction (`scripts/extract-job-requirements.mjs`), official ATS date recovery (`scripts/recover-posting-dates.mjs`), and English translation safeguards.
- **Branch 06: Temporary Global Search Index** — Independent multi-field search index (`src/lib/jobs/discovery-engine/search-index.mjs`) supporting title/skills/company/country/state/city/radius/remote/salary/employment/verification/freshness.

### Tier 3 — Candidate Intelligence & Matching
- **Branch 07: Candidate Intelligence** — Approved Master Profile retrieval (employment, training, internships, projects, education, skills, certifications, languages, preferences).
- **Branch 08: Intelligent Job Retrieval** — Single-snapshot DB context (`20261231134700_job_search_context.sql`) and hybrid pgvector + FTS search.
- **Branch 09: Mandatory Eligibility Engine** — Pre-scoring hard gates (open, verified, ≤30d original posting date, mandatory skills/experience/qualifications/languages/work authorization/geography).
- **Branch 10: Compatibility Scoring Engine** — Deterministic `v2.0.1` 100-point rubric (`skills: 40`, `experience: 25`, `role: 10`, `education: 10`, `location: 10`, `salary: 5`), unknown rescaling, `Not Enough Data` safeguard (`skills && experience && applicableWeight >= 40`).
- **Branch 11: Compatibility Ranking** — `80–100%` Excellent (Highest), `60–79%` Strong (High), `40–59%` Moderate (Medium), `20–39%` Potential (Low), `<20%` Excluded; deterministic tie-breakers.

### Tier 4 — Live Job Finder & Website Delivery
- **Branch 12: Filters & Sorting Engine** — Strict server/client filters, natural-language query parsing, saved searches, and stable cursor pagination.
- **Branch 13: Live Job Delivery API** — `/api/job-board`, `/api/job-board/v4` (temporary index), and `/api/job-board/live` (SSE `job-index-update` stream).
- **Branch 14: CareerSphere Job Finder** — Candidate UI (`/candidate/jobs`, Job Cards, Job Details, Employer Profile `/candidate/jobs/employers/[employerId]`).

### Tier 5 — Database Optimization & Administration
- **Branch 15: Selective Supabase Storage** — `planSelectivePersistence` keeping raw worldwide inventory in temporary storage; Supabase persists only profiles, displayed/saved/applied jobs, resumes, and audit history.
- **Branch 16: Admin Engine Control Center** — `/admin/jobs/engine` + `GET /api/admin/job-engine` displaying live worker heartbeat, provider health, temporary vs. permanent storage metrics, and `$0.00/mo` added cost.
