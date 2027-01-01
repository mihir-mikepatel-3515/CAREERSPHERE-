import { canonicalRecruitmentUrl, recruitmentUrl } from "../verification.mjs";
import { extractStructuredJobFields } from "./extract.mjs";

const PER_BOARD_LIMIT = 200;

export const PROVIDER_CATALOG = [
  // Official ATS & Public Government / Remote APIs (operational)
  { id: "greenhouse-groww", name: "Greenhouse (Groww India)", auth: "public-api", geo: "India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/groww/jobs?content=true" },
  { id: "greenhouse-stripe", name: "Greenhouse (Stripe)", auth: "public-api", geo: "Global / India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=false" },
  { id: "greenhouse-druva", name: "Greenhouse (Druva India)", auth: "public-api", geo: "India / Global", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/druva/jobs?content=false" },
  { id: "greenhouse-pubmatic", name: "Greenhouse (PubMatic India)", auth: "public-api", geo: "India / Global", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/pubmatic/jobs?content=false" },
  { id: "greenhouse-databricks", name: "Greenhouse (Databricks)", auth: "public-api", geo: "Global / India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/databricks/jobs?content=false" },
  { id: "greenhouse-cloudflare", name: "Greenhouse (Cloudflare)", auth: "public-api", geo: "Global / India", intervalMs: 15 * 60_000, url: "https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs?content=false" },
  { id: "ashby-linear", name: "Ashby (Linear)", auth: "public-api", geo: "Global / Remote", intervalMs: 15 * 60_000, url: "https://api.ashbyhq.com/posting-api/job-board/linear" },
  { id: "jobtech-se", name: "JobTech (Sweden Gov)", auth: "public-api", geo: "Sweden", intervalMs: 30 * 60_000, url: "https://jobsearch.api.jobtechdev.se/search?limit=100" },
  { id: "jobicy", name: "Jobicy Remote API", auth: "public-api", geo: "Global / Remote", intervalMs: 30 * 60_000, url: "https://jobicy.com/api/v2/remote-jobs?count=50" },
  { id: "arbeitnow", name: "Arbeitnow Public API", auth: "public-api", geo: "Europe / Remote", intervalMs: 30 * 60_000, url: "https://www.arbeitnow.com/api/job-board-api" },
  { id: "remoteok", name: "Remote OK Public API", auth: "public-api", geo: "Global / Remote", intervalMs: 30 * 60_000, url: "https://remoteok.com/api" },
  // Transparently classified non-automated providers (never bypassed)
  { id: "naukri", name: "Naukri.com", auth: "commercial-access", geo: "India / Gujarat", intervalMs: 0, url: null, searchUrl: "https://www.naukri.com/jobs-in-gujarat" },
  { id: "indeed", name: "Indeed India", auth: "credentials-required", geo: "India / Gujarat", intervalMs: 0, url: null, searchUrl: "https://in.indeed.com/jobs?l=Gujarat" },
  { id: "linkedin", name: "LinkedIn Jobs", auth: "restricted", geo: "Global / India", intervalMs: 0, url: null, searchUrl: "https://www.linkedin.com/jobs/search/?location=Gujarat%2C%20India" },
  { id: "foundit", name: "Foundit", auth: "commercial-access", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "apna", name: "Apna", auth: "external-search-only", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "shine", name: "Shine", auth: "external-search-only", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "workindia", name: "WorkIndia", auth: "external-search-only", geo: "India / Gujarat", intervalMs: 0, url: null },
  { id: "ojas-gujarat", name: "OJAS Gujarat", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null, searchUrl: "https://ojas.gujarat.gov.in/" },
  { id: "gpsc", name: "GPSC", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null, searchUrl: "https://gpsc.gujarat.gov.in/" },
  { id: "gsssb", name: "GSSSB", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null, searchUrl: "https://gsssb.gujarat.gov.in/" },
  { id: "gpssb", name: "GPSSB", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "anubandham", name: "Anubandham Gujarat", auth: "credentials-required", geo: "Gujarat Gov", intervalMs: 0, url: null, searchUrl: "https://anubandham.gujarat.gov.in/" },
  { id: "gujarat-high-court", name: "Gujarat High Court", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "gujarat-police", name: "Gujarat Police", auth: "external-search-only", geo: "Gujarat Gov", intervalMs: 0, url: null },
  { id: "ncs", name: "National Career Service", auth: "credentials-required", geo: "India Gov", intervalMs: 0, url: null, searchUrl: "https://www.ncs.gov.in/" },
  { id: "upsc", name: "UPSC", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null, searchUrl: "https://upsc.gov.in/" },
  { id: "ssc", name: "SSC", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null, searchUrl: "https://ssc.gov.in/" },
  { id: "rrb", name: "Railway Recruitment Boards", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null },
  { id: "ibps", name: "IBPS", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null },
  { id: "sbi", name: "SBI Careers", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null },
  { id: "indiapost", name: "India Post", auth: "external-search-only", geo: "India Gov", intervalMs: 0, url: null },
  { id: "upwork", name: "Upwork", auth: "commercial-access", geo: "Freelance / Global", intervalMs: 0, url: null },
  { id: "freelancer", name: "Freelancer", auth: "credentials-required", geo: "Freelance / Global", intervalMs: 0, url: null },
  { id: "internshala", name: "Internshala", auth: "external-search-only", geo: "India Internships", intervalMs: 0, url: null, searchUrl: "https://internshala.com/internships/" },
  { id: "usajobs", name: "USAJOBS", auth: "credentials-required", geo: "USA Gov", intervalMs: 0, url: null },
];

function stripTags(html) {
  return String(html || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeProviderPayload(providerId, payload, nowIso = new Date().toISOString()) {
  const out = [];
  if (providerId.startsWith("greenhouse-")) {
    const company = providerId.replace("greenhouse-", "").replace(/^\w/, c => c.toUpperCase());
    for (const j of (payload?.jobs || []).slice(0, PER_BOARD_LIMIT)) {
      const link = recruitmentUrl(j.absolute_url)?.href;
      if (!link || !j.title) continue;
      const loc = j.location?.name || "";
      out.push({
        id: `${providerId}:${j.id}`,
        source: "greenhouse",
        external_id: `${company.toLowerCase()}:${j.id}`,
        company,
        title: j.title,
        city: loc,
        country: /india|bengaluru|bangalore|mumbai|pune|delhi|noida|gurgaon|gurugram|hyderabad|chennai|surat|ahmedabad|gujarat|vadodara|rajkot/i.test(loc) ? "India" : "",
        state: /gujarat|surat|ahmedabad|vadodara|rajkot|valsad|vapi|navsari/i.test(loc) ? "Gujarat" : "",
        remote: /remote/i.test(loc),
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
    for (const j of (payload?.jobs || []).slice(0, PER_BOARD_LIMIT)) {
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
    for (const hit of (payload?.hits || []).slice(0, 100)) {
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
    for (const j of (payload?.jobs || []).slice(0, 50)) {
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
    for (const j of (payload?.data || []).slice(0, PER_BOARD_LIMIT)) {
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
    for (const j of (Array.isArray(payload) ? payload : []).slice(1, 101)) {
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

export async function runLiveDiscoveryCycle({ store, index, fetchImpl = fetch, timeoutMs = 15_000 }) {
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
        searchUrl: provider.searchUrl || null,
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
        const extracted = extractStructuredJobFields(job);
        const enriched = { ...job, skills: extracted.skills, requirements: extracted.requirements };
        const key = enriched.canonical_url || enriched.source_url || enriched.id;
        store.put(key, {
          status: enriched.verification_status === "pending" ? "raw" : "verified",
          raw: job,
          metadata: { providerId: provider.id, source: enriched.source, original_posted_at: enriched.original_posted_at },
          requirements: enriched.requirements,
          verification: { status: enriched.verification_status, last_verified_at: enriched.last_verified_at },
          normalized: enriched,
        });
        const idxRes = index.upsert(enriched);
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
