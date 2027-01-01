import { normalized, verificationPriority } from "../intelligence.mjs";
import { haversineKm } from "../gujarat-locations.mjs";

export function createTemporarySearchIndex() {
  const byCanonical = new Map();
  let duplicatesMerged = 0;

  function pickStronger(existing, incoming) {
    const pExisting = verificationPriority[existing.verification_status] ?? 99;
    const pIncoming = verificationPriority[incoming.verification_status] ?? 99;
    if (pIncoming < pExisting) return incoming;
    if (pIncoming > pExisting) return existing;
    const tExisting = Date.parse(existing.last_verified_at || existing.original_posted_at || 0) || 0;
    const tIncoming = Date.parse(incoming.last_verified_at || incoming.original_posted_at || 0) || 0;
    return tIncoming >= tExisting ? incoming : existing;
  }

  function upsert(doc) {
    const key = doc.canonical_url || doc.source_url || doc.id;
    if (!key) throw new Error("Search index document requires canonical_url, source_url, or id.");
    if (doc.status === "expired" || doc.status === "closed" || doc.closed_at) {
      byCanonical.delete(key);
      return { action: "removed", key };
    }
    const existing = byCanonical.get(key);
    if (existing) {
      duplicatesMerged++;
      const winner = pickStronger(existing, doc);
      const sources = [...new Set([...(existing.sources || [existing.source]), doc.source].filter(Boolean))];
      byCanonical.set(key, { ...winner, sources });
      return { action: "merged", key };
    }
    byCanonical.set(key, { ...doc, sources: [doc.source].filter(Boolean) });
    return { action: "inserted", key };
  }

  function remove(key) {
    return byCanonical.delete(key);
  }

  function search(filters = {}, now = new Date()) {
    const q = normalized(filters.query || "");
    const maxAgeMs = (filters.maxAgeDays ?? 30) * 86400000;
    const results = [];
    for (const doc of byCanonical.values()) {
      if (doc.status !== "active" || doc.closed_at) continue;
      if (filters.verifiedOnly && !Object.hasOwn(verificationPriority, doc.verification_status)) continue;
      if (filters.freshOnly) {
        const postedMs = Date.parse(doc.original_posted_at || "");
        if (!Number.isFinite(postedMs) || now.getTime() - postedMs > maxAgeMs || postedMs > now.getTime()) continue;
      }
      if (filters.country && normalized(doc.country) !== normalized(filters.country)) continue;
      if (filters.state && normalized(doc.state) !== normalized(filters.state)) continue;
      if (filters.city && normalized(doc.city) !== normalized(filters.city)) continue;
      if (filters.remoteOnly && !doc.remote && doc.requirements?.workplace !== "remote") continue;
      if (filters.employmentType && normalized(doc.job_type) !== normalized(filters.employmentType)) continue;
      if (filters.minSalary != null) {
        const salary = doc.salary_max ?? doc.salary_min;
        if (salary == null || salary < filters.minSalary) continue;
      }
      if (filters.skill) {
        const target = normalized(filters.skill);
        const skills = [...(doc.skills || []), ...(doc.requirements?.mandatorySkills || []), ...(doc.requirements?.preferredSkills || [])];
        if (!skills.some(s => normalized(s).includes(target))) continue;
      }
      if (q) {
        const haystack = normalized([doc.title, doc.company, doc.city, doc.state, doc.country, ...(doc.skills || [])].join(" "));
        if (!haystack.includes(q)) continue;
      }
      let distanceKm = null;
      if (filters.radiusKm != null && filters.lat != null && filters.lon != null) {
        if (doc.workplace_lat == null || doc.workplace_lon == null) continue;
        distanceKm = Math.round(haversineKm(filters.lat, filters.lon, doc.workplace_lat, doc.workplace_lon, true) * 10) / 10;
        if (distanceKm > filters.radiusKm) continue;
      }
      results.push(distanceKm == null ? doc : { ...doc, km: distanceKm });
    }
    return results;
  }

  function metrics() {
    const byCountry = {};
    const byState = {};
    let verified = 0;
    let fresh = 0;
    const cutoff = Date.now() - 30 * 86400000;
    for (const doc of byCanonical.values()) {
      if (Object.hasOwn(verificationPriority, doc.verification_status)) verified++;
      const posted = Date.parse(doc.original_posted_at || "");
      if (Number.isFinite(posted) && posted >= cutoff) fresh++;
      if (doc.country) byCountry[doc.country] = (byCountry[doc.country] || 0) + 1;
      if (doc.state) byState[doc.state] = (byState[doc.state] || 0) + 1;
    }
    return {
      adapter: "local-memory-index",
      count: byCanonical.size,
      duplicatesMerged,
      verified,
      fresh,
      byCountry,
      byState,
      estimatedMonthlyCostUsd: 0,
    };
  }

  return { upsert, remove, search, metrics };
}
