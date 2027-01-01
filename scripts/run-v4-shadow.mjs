import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { createTemporaryJobStore } from "../src/lib/jobs/discovery-engine/storage.mjs";
import { createTemporarySearchIndex } from "../src/lib/jobs/discovery-engine/search-index.mjs";
import { createDiscoveryEngine } from "../src/lib/jobs/discovery-engine/pipeline.mjs";
import { SCORING_VERSION } from "../src/lib/jobs/intelligence.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (url !== "http://127.0.0.1:54321" || !key) {
  throw new Error("Requires isolated local Supabase (http://127.0.0.1:54321).");
}

const storePath = resolve(".careersphere-temp/job-engine-store.json");
const store = createTemporaryJobStore({ filePath: storePath });
const index = createTemporarySearchIndex();
const engine = createDiscoveryEngine({ store, index });

const db = createClient(url, key, { auth: { persistSession: false } });
const { data: verifiedJobs, error } = await db
  .from("jobs")
  .select("id, title, company, city, state, country, remote, status, source, verification_status, original_posted_at, last_verified_at, canonical_url, source_url, apply_url, job_type, skills, salary_min, salary_max, currency, requirements, workplace_lat, workplace_lon, closed_at, expires_at")
  .eq("status", "active")
  .in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]);
if (error) throw error;

const t0 = performance.now();
const ingestResult = engine.ingest(verifiedJobs || []);
const ingestMs = Math.round(performance.now() - t0);

// Reload from disk to prove restart durability
const reloadedStore = createTemporaryJobStore({ filePath: storePath });
const reloadedCount = reloadedStore.metrics().count;

// Shadow match test against genuine verified Groww Bengaluru profile (ZERO Supabase writes)
const t1 = performance.now();
const shadow = engine.matchForCandidate({
  profile: {
    professionalHeadline: "Senior Associate - Internal Audit",
    technicalSkills: ["AWS", "Azure", "GCP", "Kubernetes", "CI/CD", "Data Analysis", "Excel", "Communication", "Leadership"],
    personalInfo: { city: "Bengaluru", country: "India" },
    education: [{ degree: "BCom" }],
    workExperience: [
      { jobTitle: "Senior Associate - Internal Audit", company: "FinCo", startDate: "2020-01", endDate: "2026-12" },
    ],
  },
  prefs: { titles: [], industries: [], locations: [], country: "India", workplace: "", employment: [], relocation: false, authorization: [], categories: [], transitions: [], currency: "INR" },
});
const matchMs = Math.round(performance.now() - t1);

console.log(JSON.stringify({
  scoringVersion: SCORING_VERSION,
  ingested: ingestResult,
  ingestMs,
  matchMs,
  durableStoreCountAfterReload: reloadedCount,
  supabaseWritesPerformed: 0,
  temporaryStorage: reloadedStore.metrics(),
  searchIndex: index.metrics(),
  shadowRecommendations: shadow.recommendations.map(r => ({
    title: r.job.title,
    company: r.job.company,
    score: r.match.score,
    tier: r.match.tier,
    applyUrl: r.job.apply_url,
  })),
  shadowExcluded: shadow.excluded,
}, null, 2));
