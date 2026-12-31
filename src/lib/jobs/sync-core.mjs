import { ingestionEvidence } from "./verification.mjs";
import { findLocationMatch } from "./gujarat-locations.mjs";

export const UPSERT_BATCH_SIZE = 500;

export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function buildDedupeKey(title, company, location) {
  // Preserve the original eligibility text. Only normalize the grouping key.
  const place = String(location || "").trim().toLowerCase()
    .replace(/\s*·\s*time zones?\s+.*$/, "")
    .replace(/^remote\s*\(([^()]+)\)$/, "$1")
    .replace(/^(?:usa?|u\.s\.(?:a\.)?|united states of america)(?: only)?$/, "united states")
    .replace(/^(?:uk|u\.k\.)(?: only)?$/, "united kingdom")
    .replace(/^(?:anywhere in the world|worldwide|global)$/, "worldwide");
  return [title, company, place]
    .map((part) => String(part || "").trim().toLowerCase().replace(/\s+/g, " "))
    .join("|")
    .replace(/[^\p{L}\p{N}| ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function toDatabaseJob(job, now = new Date()) {
  const location = String(job.location || "").trim();
  const parts = location.split(",").map((part) => part.trim()).filter(Boolean);
  const matched = findLocationMatch(location);
  const city = job.source==="smartrecruiters" ? parts[0] : matched?.city || parts[0] || null;
  const state = matched?.state || (parts.length > 2 ? parts[1] : null);
  const country = matched?.country || job.country || parts.at(-1) || null;
  return {
    source: job.source,
    source_name: job.sourceName,
    external_id: job.externalId,
    title: job.title,
    company: job.company,
    company_logo: job.companyLogo || null,
    city,
    state,
    country,
    location_text: location || null,
    remote: Boolean(job.remote),
    job_type: job.jobType,
    category: job.category || null,
    skills: job.skills || [],
    ...(job.listingDetails?{listing_details:job.listingDetails}:{}),
    ...(job.recruitment?{recruitment:job.recruitment}:{}),
    snippet: String(job.description || "").slice(0, 600),
    salary_min: job.salaryMin,
    salary_max: job.salaryMax,
    currency: job.currency || null,
    posted_at: new Date(job.postedAt).toISOString(),
    expires_at: job.expiresAt ? new Date(job.expiresAt).toISOString() : null,
    source_url: job.sourceUrl,
    dedupe_key: job.dedupeKey || buildDedupeKey(job.title, job.company, location),
    status: "active",
    updated_at: now.toISOString(),
  };
}

export async function upsertProviderJobs(supabase, jobs) {
  let inserted = 0;
  let updated = 0;
  for (let offset = 0; offset < jobs.length; offset += UPSERT_BATCH_SIZE) {
    const batch = jobs.slice(offset, offset + UPSERT_BATCH_SIZE);
    const source = batch[0]?.source;
    if (!source) continue;
    const externalIds = batch.map((job) => job.externalId);
    // PostgREST encodes IN lists in the URL. Bound encoded bytes separately from write batches.
    const existingIds = new Set();
    for (let first = 0; first < externalIds.length;) {
      let size = 0;
      const ids = [];
      while (first < externalIds.length) {
        const id = externalIds[first];
        size += encodeURIComponent(id).length + 12;
        if (ids.length && size > 4800) break;
        ids.push(id);
        first++;
      }
      const { data, error } = await supabase.from("jobs").select("external_id")
        .eq("source", source).in("external_id", ids);
      if (error) throw error;
      for (const row of data || []) existingIds.add(row.external_id);
    }
    const { error } = await supabase
      .from("jobs")
      .upsert(batch.map(job => ({ ...toDatabaseJob(job), ...ingestionEvidence(job, new Date()) })), { onConflict: "source,external_id" });
    if (error) throw error;
    updated += batch.filter((job) => existingIds.has(job.externalId)).length;
    inserted += batch.filter((job) => !existingIds.has(job.externalId)).length;
  }
  return { inserted, updated };
}
