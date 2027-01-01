import { canonicalRecruitmentUrl, recruitmentUrl } from "../verification.mjs";

export const PROVIDER_CATALOG = [
  { id: "greenhouse-groww", name: "Greenhouse (Groww India)", auth: "public-api", geo: "India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/groww/jobs?content=true" },
  { id: "greenhouse-stripe", name: "Greenhouse (Stripe)", auth: "public-api", geo: "Global / India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=false" },
  { id: "ashby-linear", name: "Ashby (Linear)", auth: "public-api", geo: "Global / Remote", intervalMs: 15 * 60_000, url: "https://api.ashbyhq.com/posting-api/job-board/linear" },
  { id: "jobtech-se", name: "JobTech (Sweden Gov)", auth: "public-api", geo: "Sweden", intervalMs: 30 * 60_000, url: "https://jobsearch.api.jobtechdev.se/search?limit=20" },
  { id: "jobicy", name: "Jobicy Remote API", auth: "public-api", geo: "Global / Remote", intervalMs: 30 * 60_000, url: "https://jobicy.com/api/v2/remote-jobs?count=20" },
  { id: "arbeitnow", name: "Arbeitnow Public API", auth: "public-api", geo: "Europe / Remote", intervalMs: 30 * 60_000, url: "https://www.arbeitnow.com/api/job-board-api" },
  { id: "remoteok", name: "Remote OK Public API", auth: "public-api", geo: "Global / Remote", intervalMs: 30 * 60_000, url: "https://remoteok.com/api" },
  // Credential-gated / restricted (recorded transparently, never bypassed)
  { id: "naukri", name: "Naukri.com", auth: "credential-gated", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "linkedin", name: "LinkedIn Jobs", auth: "restricted", geo: "Global / India", intervalMs: 0, url: null },
  { id: "indeed", name: "Indeed India", auth: "credential-gated", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "ojas-gujarat", name: "OJAS Gujarat", auth: "no-public-api", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "gpsc", name: "GPSC", auth: "no-public-api", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "anubandham", name: "Anubandham Gujarat", auth: "credential-gated", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "usajobs", name: "USAJOBS", auth: "credential-gated", geo: "USA Gov", intervalMs: 0, url: null },
];

function stripTags(html) {
  return String(html || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeProviderPayload(providerId, payload, nowIso = new Date().toISOString()) {
  const out = [];
  if (providerId === "greenhouse-groww" || providerId === "greenhouse-stripe") {
    const company = providerId === "greenhouse-groww" ? "Groww" : "Stripe";
    for (const j of (payload?.jobs || []).slice(0, 40)) {
      const link = recruitmentUrl(j.absolute_url)?.href;
      if (!link || !j.title) continue;
      out.push({
        id: `${providerId}:${j.id}`,
        source: "greenhouse",
        external_id: `${company.toLowerCase()}:${j.id}`,
        company,
        title: j.title,
        city: j.location?.name || "",
        country: /india|bengaluru|bangalore|mumbai|pune|delhi|surat|ahmedabad|gujarat/i.test(j.location?.name || "") ? "India" : "",
        remote: /remote/i.test(j.location?.name || ""),
        status: "active",
        verification_status: "employer",
        original_posted_at: j.first_published || j.updated_at || null,
        last_verified_at: nowIso,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(j.content).slice(0, 6000),
      });
    }
  } else if (providerId === "ashby-linear") {
    for (const j of (payload?.jobs || []).slice(0, 30)) {
      const link = recruitmentUrl(j.jobUrl || j.applyUrl)?.href;
      if (!link || !j.title) continue;
      out.push({
        id: `ashby-linear:${j.id}`,
        source: "ashby",
        external_id: `linear:${j.id}`,
        company: "Linear",
        title: j.title,
        city: j.location || "",
        country: j.location || "",
        remote: Boolean(j.isRemote),
        status: "active",
        verification_status: "employer",
        original_posted_at: j.publishedAt || null,
        last_verified_at: nowIso,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(j.descriptionPlain || j.descriptionHtml).slice(0, 6000),
      });
    }
  } else if (providerId === "jobtech-se") {
    for (const hit of (payload?.hits || []).slice(0, 20)) {
      const link = recruitmentUrl(hit.webpage_url)?.href;
      if (!link || !hit.headline) continue;
      out.push({
        id: `jobtech:${hit.id}`,
        source: "jobtech",
        external_id: String(hit.id),
        company: hit.employer?.name || "Unknown",
        title: hit.headline,
        city: hit.workplace_address?.municipality || "",
        country: "Sweden",
        remote: false,
        status: "active",
        verification_status: "government",
        original_posted_at: hit.publication_date || null,
        last_verified_at: nowIso,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(hit.description?.text || "").slice(0, 6000),
      });
    }
  } else if (providerId === "jobicy") {
    for (const j of (payload?.jobs || []).slice(0, 20)) {
      const link = recruitmentUrl(j.url)?.href;
      if (!link || !j.jobTitle) continue;
      out.push({
        id: `jobicy:${j.id}`,
        source: "jobicy",
        external_id: String(j.id),
        company: j.companyName || "Unknown",
        title: j.jobTitle,
        city: "",
        country: j.jobGeo || "Worldwide",
        remote: true,
        status: "active",
        verification_status: "pending",
        original_posted_at: j.pubDate || null,
        last_verified_at: null,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(j.jobDescription || "").slice(0, 6000),
      });
    }
  } else if (providerId === "arbeitnow") {
    for (const j of (payload?.data || []).slice(0, 20)) {
      const link = recruitmentUrl(j.url)?.href;
      if (!link || !j.title) continue;
      out.push({
        id: `arbeitnow:${j.slug}`,
        source: "arbeitnow",
        external_id: String(j.slug),
        company: j.company_name || "Unknown",
        title: j.title,
        city: j.location || "",
        country: j.remote ? "Remote" : "",
        remote: Boolean(j.remote),
        status: "active",
        verification_status: "pending",
        original_posted_at: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
        last_verified_at: null,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(j.description || "").slice(0, 6000),
      });
    }
  } else if (providerId === "remoteok") {
    for (const j of (Array.isArray(payload) ? payload : []).slice(1, 21)) {
      const link = recruitmentUrl(j?.url)?.href;
      if (!link || !j?.position) continue;
      out.push({
        id: `remoteok:${j.id}`,
        source: "remoteok",
        external_id: String(j.id),
        company: j.company || "Unknown",
        title: j.position,
        city: "",
        country: j.location || "Remote",
        remote: true,
        status: "active",
        verification_status: "pending",
        original_posted_at: j.date || null,
        last_verified_at: null,
        source_url: link,
        apply_url: link,
        canonical_url: canonicalRecruitmentUrl(link),
        description: stripTags(j.description || "").slice(0, 6000),
      });
    }
  }
  return out;
}

export async function runLiveDiscoveryCycle({ store, index, fetchImpl = fetch, timeoutMs = 12_000 }) {
  const startedAt = new Date().toISOString();
  const providerResults = [];
  let totalDiscovered = 0;
  let totalMerged = 0;
  let operationalCount = 0;
  let failureCount = 0;

  for (const provider of PROVIDER_CATALOG) {
    if (!provider.url) {
      providerResults.push({
        id: provider.id,
        name: provider.name,
        status: provider.auth,
        geo: provider.geo,
        discovered: 0,
        lastAttemptedAt: null,
        lastSucceededAt: null,
      });
      continue;
    }

    const attemptedAt = new Date().toISOString();
    try {
      const res = await fetchImpl(provider.url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { Accept: "application/json", "User-Agent": "CareerSphere-Discovery/1.0 (+local)" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const jobs = normalizeProviderPayload(provider.id, json, attemptedAt);
      let merged = 0;
      for (const job of jobs) {
        const key = job.canonical_url || job.source_url || job.id;
        store.put(key, {
          status: job.verification_status === "pending" ? "raw" : "verified",
          raw: job,
          metadata: { providerId: provider.id, source: job.source, original_posted_at: job.original_posted_at },
          verification: { status: job.verification_status, last_verified_at: job.last_verified_at },
          normalized: job,
        });
        const idxRes = index.upsert(job);
        if (idxRes.action === "merged") merged++;
      }
      operationalCount++;
      totalDiscovered += jobs.length;
      totalMerged += merged;
      providerResults.push({
        id: provider.id,
        name: provider.name,
        status: "operational",
        geo: provider.geo,
        discovered: jobs.length,
        merged,
        lastAttemptedAt: attemptedAt,
        lastSucceededAt: new Date().toISOString(),
      });
    } catch (error) {
      failureCount++;
      providerResults.push({
        id: provider.id,
        name: provider.name,
        status: "error",
        geo: provider.geo,
        discovered: 0,
        error: error.message || "fetch failed",
        lastAttemptedAt: attemptedAt,
        lastSucceededAt: null,
      });
    }
  }

  return {
    startedAt,
    completedAt: new Date().toISOString(),
    workerHeartbeat: new Date().toISOString(),
    operationalProviders: operationalCount,
    totalProviders: PROVIDER_CATALOG.length,
    failureCount,
    totalDiscovered,
    totalMerged,
    temporaryStorage: store.metrics(),
    searchIndex: index.metrics(),
    providers: providerResults,
  };
}
