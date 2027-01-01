# Phase 4 — Global Job Discovery & Temporary Cloud Search Architecture

Date: `2027-01-01`
Branch: `codex/testing` (baseline: `f653dd0`)
Feature Flag: `JOB_ENGINE_V4_ENABLED` (default `false`; existing Supabase-backed Job Finder stays operational during incremental migration)

## 1. Existing Architecture Bottlenecks

- **Supabase used as a raw warehouse:** All `21,559` discovered vacancies (`21,073` active, `483` expired) are permanently stored in PostgreSQL, even though only `345` are verified active and only `174` are fresh (≤ 30 days).
- **Missing posting dates:** `20,928` legacy rows originally lacked `original_posted_at` (all had `source_url`). Official Greenhouse/Ashby API recovery (`f653dd0`) recovered `195/200` genuine dates and caught `5` closed `HTTP 404` vacancies.
- **Gujarat coverage gap (`0` verified):** `94` active Gujarat rows exist in the catalog, but they come primarily from non-ATS aggregator feeds lacking authorized official posting-date/detail APIs. No unverified rows are promoted.
- **Duplicate/repeated work:** Without a TTL temporary staging store and independent search index, raw descriptions, translations, and intermediate search states hit PostgreSQL directly.

## 2. Cloud Service Evaluation (Minimum Necessary, Zero Paid Provisioning)

| Option | Fit | Decision |
|---|---|---|
| **Local TTL In-Memory/Adapter** | Zero cost, instant dev/CI, full interface parity | **Selected for local/testing now** (`src/lib/jobs/discovery-engine/storage.mjs`) |
| **Upstash Redis** | Ideal for TTL cache, rate limits, dedupe locks, small queues | **Optional future hosted adapter** (swap via storage interface; not provisioned) |
| **Cloudflare R2** | Cheap blob storage for raw descriptions/evidence | **Optional future hosted adapter** (not provisioned) |
| **Typesense / Meilisearch** | Dedicated fast global search index outside Postgres | **Optional future hosted adapter** (`src/lib/jobs/discovery-engine/search-index.mjs` defines contract; not provisioned) |
| **Supabase PostgreSQL** | Permanent app data (profiles, saved/applied jobs, resumes, audit) | **Retained for selective permanent storage only** |

## 3. Target Pipeline

```text
Worldwide Discovery (authorized APIs / ATS / RSS / Gov)
  → Temporary TTL Raw Storage
  → Normalization & Canonical URL Deduplication
  → English Translation (preserve original text)
  → Official Verification (original_posted_at + open status)
  → Evidence-Backed Requirements Extraction
  → Temporary Global Search Index (independent of Supabase)
  → Dynamic Candidate Geo-Priority + Scoring Engine v2.0.1
  → Descending Ranking (20% floor, 80% Excellent, Not Enough Data excluded)
  → Job Display
  → Selective Permanent Supabase Storage (displayed / saved / applied / audit ONLY)
```

## 4. Incremental Migration & Rollback

1. Keep existing Supabase-backed Job Finder fully functional (zero destructive deletes).
2. Add pluggable `TemporaryJobStore`, `TemporarySearchIndex`, `buildGeoPriorityTiers`, and `runDiscoveryPipeline` behind `JOB_ENGINE_V4_ENABLED`.
3. Add read-only Admin telemetry endpoint (`/api/admin/job-engine`) for monitoring temporary vs. permanent storage metrics.
4. Only after full live parity verification and explicit user approval: enable `JOB_ENGINE_V4_ENABLED=true` and optionally wire Upstash Redis / R2 / Typesense adapters.
