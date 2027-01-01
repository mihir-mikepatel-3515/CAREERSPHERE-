import { assessVacancy, defaults, rankVacancies } from "../intelligence.mjs";
import { createTemporaryJobStore } from "./storage.mjs";
import { createTemporarySearchIndex } from "./search-index.mjs";

export function isJobEngineV4Enabled() {
  return process.env.JOB_ENGINE_V4_ENABLED === "true";
}

export function planSelectivePersistence(candidates, { savedIds = new Set(), appliedIds = new Set(), displayedIds = new Set() } = {}) {
  const persist = [];
  const keepTemporary = [];
  for (const doc of candidates) {
    const id = doc.id || doc.canonical_url;
    if (savedIds.has(id) || appliedIds.has(id) || displayedIds.has(id)) {
      persist.push(doc);
    } else {
      keepTemporary.push(doc);
    }
  }
  return { persist, keepTemporary };
}

export function createDiscoveryEngine({ store = createTemporaryJobStore(), index = createTemporarySearchIndex(), settings = defaults } = {}) {
  function ingest(vacancies = []) {
    let inserted = 0;
    let merged = 0;
    let removed = 0;
    for (const raw of vacancies) {
      const id = raw.canonical_url || raw.source_url || raw.id;
      store.put(id, {
        status: raw.status === "expired" || raw.closed_at ? "expired" : "indexed",
        raw,
        metadata: { source: raw.source, external_id: raw.external_id, original_posted_at: raw.original_posted_at },
        requirements: raw.requirements || null,
        verification: { status: raw.verification_status, last_verified_at: raw.last_verified_at },
        normalized: raw,
      });
      const res = index.upsert(raw);
      if (res.action === "inserted") inserted++;
      else if (res.action === "merged") merged++;
      else if (res.action === "removed") removed++;
    }
    return { inserted, merged, removed };
  }

  function matchForCandidate({ profile, prefs, filters = {}, now = new Date() }) {
    const candidates = index.search({ ...filters, verifiedOnly: true, freshOnly: true, maxAgeDays: settings.maximumAge }, now);
    const scored = [];
    const excluded = { notEnoughData: 0, ineligible: 0, belowThreshold: 0 };
    for (const job of candidates) {
      const match = assessVacancy(job, profile, prefs, settings, now);
      if (!match.hasEnoughData) { excluded.notEnoughData++; continue; }
      if (!match.eligible) { excluded.ineligible++; continue; }
      if (!match.visible) { excluded.belowThreshold++; continue; }
      scored.push({ job, match });
    }
    const ranked = rankVacancies(scored, settings.sort || "best-match");
    return {
      recommendations: ranked,
      excluded,
      totalScanned: candidates.length,
    };
  }

  function metrics() {
    return {
      featureFlagEnabled: isJobEngineV4Enabled(),
      temporaryStorage: store.metrics(),
      searchIndex: index.metrics(),
    };
  }

  return { store, index, ingest, matchForCandidate, metrics };
}
