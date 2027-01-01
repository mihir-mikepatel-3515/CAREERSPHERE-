import test from "node:test";
import assert from "node:assert/strict";
import { createTemporaryJobStore } from "../src/lib/jobs/discovery-engine/storage.mjs";
import { createTemporarySearchIndex } from "../src/lib/jobs/discovery-engine/search-index.mjs";
import { buildGeoPriorityTiers } from "../src/lib/jobs/discovery-engine/geo-priority.mjs";
import { createDiscoveryEngine, planSelectivePersistence } from "../src/lib/jobs/discovery-engine/pipeline.mjs";

const now = new Date("2027-01-01T12:00:00Z");
const freshPosted = new Date(now.getTime() - 2 * 86400000).toISOString();
const freshVerified = new Date(now.getTime() - 86400000).toISOString();

function vacancy(overrides = {}) {
  return {
    id: overrides.id || "v1",
    title: "React Developer",
    company: "Acme Tech",
    city: "Surat",
    state: "Gujarat",
    country: "India",
    remote: false,
    status: "active",
    source: "greenhouse",
    verification_status: "employer",
    original_posted_at: freshPosted,
    last_verified_at: freshVerified,
    canonical_url: overrides.canonical_url || "https://boards.greenhouse.io/acme/jobs/1",
    apply_url: overrides.apply_url || "https://boards.greenhouse.io/acme/jobs/1",
    job_type: "full-time",
    skills: ["React", "TypeScript"],
    workplace_lat: 21.1702,
    workplace_lon: 72.8311,
    requirements: { mandatorySkills: ["React"], minimumMonths: 12 },
    ...overrides,
  };
}

test("temporary job store enforces TTL expiration, cleanup, and zero-cost metrics", () => {
  let clock = 1000;
  const store = createTemporaryJobStore({ ttlMs: 5000, now: () => clock });
  store.put("a", { status: "raw", raw: { title: "Job A" } });
  store.put("b", { status: "indexed", raw: { title: "Job B" } }, 10000);
  assert.equal(store.metrics().count, 2);
  clock = 7000;
  assert.equal(store.get("a"), null);
  assert.ok(store.get("b"));
  assert.equal(store.metrics().expiredRemoved, 1);
  assert.equal(store.metrics().estimatedMonthlyCostUsd, 0);
});

test("temporary search index deduplicates canonical URLs preferring stronger verification and removes closed jobs", () => {
  const index = createTemporarySearchIndex();
  assert.equal(index.upsert(vacancy({ id: "mirror", source: "arbeitnow", verification_status: "admin-reviewed" })).action, "inserted");
  assert.equal(index.upsert(vacancy({ id: "official", source: "greenhouse", verification_status: "employer" })).action, "merged");
  const hits = index.search({ verifiedOnly: true, freshOnly: true }, now);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].id, "official");
  assert.deepEqual(hits[0].sources.sort(), ["arbeitnow", "greenhouse"]);
  assert.equal(index.metrics().duplicatesMerged, 1);

  assert.equal(index.upsert(vacancy({ id: "official", status: "expired" })).action, "removed");
  assert.equal(index.search({}, now).length, 0);
});

test("temporary search index filters by radius, remote, skill, salary, and freshness independently of Supabase", () => {
  const index = createTemporarySearchIndex();
  index.upsert(vacancy({ id: "surat", city: "Surat", workplace_lat: 21.1702, workplace_lon: 72.8311, salary_max: 800000 }));
  index.upsert(vacancy({ id: "ahmedabad", canonical_url: "https://ex.com/2", city: "Ahmedabad", workplace_lat: 23.0225, workplace_lon: 72.5714 }));
  index.upsert(vacancy({ id: "stale", canonical_url: "https://ex.com/3", original_posted_at: new Date(now.getTime() - 40 * 86400000).toISOString() }));
  // Navsari -> Surat (~30 km), Ahmedabad (~230 km)
  const nearby = index.search({ lat: 20.9467, lon: 72.9520, radiusKm: 100, freshOnly: true, verifiedOnly: true }, now);
  assert.deepEqual(nearby.map(j => j.id), ["surat"]);
  assert.equal(index.search({ minSalary: 700000 }, now).length, 1);
  assert.equal(index.search({ skill: "typescript", freshOnly: true }, now).length, 2);
});

test("dynamic candidate geo-priority tiers adapt without hardcoding user location globally", () => {
  const navsariTiers = buildGeoPriorityTiers({ personalInfo: { city: "Navsari", state: "Gujarat", country: "India" } });
  assert.equal(navsariTiers[0].targets[0], "Navsari");
  assert.equal(navsariTiers[1].targets[0], "Gujarat");
  assert.ok(navsariTiers.find(t => t.scope === "neighbouring-states")?.targets.includes("Maharashtra"));
  assert.ok(navsariTiers.find(t => t.scope === "nearby-countries")?.targets.includes("United Arab Emirates"));

  const stockholmTiers = buildGeoPriorityTiers({ personalInfo: { city: "Stockholm", country: "Sweden" } });
  assert.equal(stockholmTiers[0].targets[0], "Stockholm");
  assert.ok(stockholmTiers.find(t => t.scope === "nearby-countries")?.targets.includes("Norway"));
});

test("unified discovery pipeline integrates Scoring v2.0.1 and selective Supabase persistence", () => {
  const engine = createDiscoveryEngine();
  engine.ingest([
    vacancy({ id: "good", canonical_url: "https://ex.com/good" }),
    vacancy({ id: "missing", canonical_url: "https://ex.com/missing", skills: [], requirements: {} }),
    vacancy({ id: "ineligible", canonical_url: "https://ex.com/inel", requirements: { mandatorySkills: ["Kubernetes"], minimumMonths: 12 } }),
  ]);
  const res = engine.matchForCandidate({
    profile: {
      professionalHeadline: "React Developer",
      technicalSkills: ["React", "TypeScript"],
      personalInfo: { city: "Surat", country: "India" },
      workExperience: [{ jobTitle: "React Developer", startDate: "2023-01", endDate: "2026-01" }],
    },
    prefs: { titles: [], industries: [], locations: [], country: "India", workplace: "", employment: [], relocation: false, authorization: [], categories: [], transitions: [], currency: "INR" },
    now,
  });
  assert.deepEqual(res.recommendations.map(r => r.job.id), ["good"]);
  assert.equal(res.excluded.notEnoughData, 1);
  assert.equal(res.excluded.ineligible, 1);

  const plan = planSelectivePersistence(engine.index.search({}, now), { displayedIds: new Set(["good"]) });
  assert.deepEqual(plan.persist.map(d => d.id), ["good"]);
  assert.equal(plan.keepTemporary.length, 2);
});

test("durable file-backed TTL store survives restart cleanly", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "cs-ttl-"));
  const filePath = join(dir, "store.json");
  try {
    const s1 = createTemporaryJobStore({ filePath, ttlMs: 60000 });
    s1.put("persist-1", { status: "indexed", raw: { title: "Durable Job" } });
    const s2 = createTemporaryJobStore({ filePath, ttlMs: 60000 });
    assert.equal(s2.get("persist-1")?.raw?.title, "Durable Job");
    assert.equal(s2.metrics().durableAcrossRestarts, true);
    assert.equal(s2.metrics().adapter, "local-durable-file-ttl");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("live discovery worker isolates provider failures and preserves credential-gated transparency", async () => {
  const { runLiveDiscoveryCycle } = await import("../src/lib/jobs/discovery-engine/worker.mjs");
  const store = createTemporaryJobStore();
  const index = createTemporarySearchIndex();
  const fakeFetch = async (url) => {
    if (url.includes("remoteok")) throw new Error("timeout");
    return {
      ok: true,
      json: async () => url.includes("jobicy")
        ? { jobs: [{ id: 1, jobTitle: "Remote React Dev", companyName: "Co", url: "https://jobicy.com/jobs/1", jobGeo: "Worldwide", pubDate: freshPosted }] }
        : { jobs: [], hits: [], data: [] },
    };
  };
  const summary = await runLiveDiscoveryCycle({ store, index, fetchImpl: fakeFetch });
  assert.equal(summary.failureCount, 1);
  assert.ok(summary.operationalProviders >= 5);
  assert.equal(summary.providers.find(p => p.id === "naukri")?.status, "commercial-access");
  assert.equal(summary.providers.find(p => p.id === "ojas-gujarat")?.status, "external-search-only");
});

test("deterministic extractor pulls grounded skills and experience with literal evidence", async () => {
  const { extractStructuredJobFields } = await import("../src/lib/jobs/discovery-engine/extract.mjs");
  const out = extractStructuredJobFields({
    title: "Senior React Developer",
    description: "We need 3 years of experience with React, TypeScript, and PostgreSQL. Strong communication required.",
    city: "Bengaluru",
    country: "India",
  });
  assert.ok(out.skills.includes("React"));
  assert.ok(out.skills.includes("TypeScript"));
  assert.ok(out.skills.includes("PostgreSQL"));
  assert.equal(out.requirements.minimumMonths, 36);
  assert.equal(out.requirements.extractionVersion, "2.0.2");
  assert.ok(out.requirements.extractionEvidence.length >= 3);

  const fresher = extractStructuredJobFields({
    title: "Entry-level Business Analyst",
    description: "No prior experience required. Bachelor degree in Commerce. Power BI and SQL helpful.",
    city: "Surat",
    country: "India",
  });
  assert.equal(fresher.requirements.noExperienceRequired, true);
  assert.equal(fresher.requirements.minimumMonths, 0);
  assert.ok(fresher.skills.includes("Power BI"));
  assert.ok(fresher.skills.includes("SQL"));
  assert.ok(fresher.requirements.qualifications.length >= 1);
});
