import { normalized } from "./intelligence.mjs";
import { canonicalRecruitmentUrl, recruitmentUrl } from "./verification.mjs";

import { teachingOrigin, teachingPostingUrl, teachingPublication } from "./teaching-vacancies.mjs";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function officialVacancyRequest(job) {
  const source = recruitmentUrl(job.source_url);
  if (!source) return null;
  if (job.source === "jobtech" && /^\d{5,20}$/.test(job.external_id) &&
      source.origin === "https://arbetsformedlingen.se" &&
      source.pathname === "/platsbanken/annonser/" + job.external_id) {
    return "https://jobsearch.api.jobtechdev.se/ad/" + job.external_id;
  }
  if (job.source==="teaching-vacancies") {
    const posting = teachingPostingUrl(job.source_url);
    return posting && posting.pathname===`/jobs/${job.external_id}` ?
      `${teachingOrigin}/api/v1${posting.pathname}.json` : null;
  }
  const [board,id,extra] = String(job.external_id || "").split(":");
  if (extra || !/^[a-z0-9_-]{1,70}$/i.test(board) || !id) return null;
  const path = source.pathname.split("/").filter(Boolean);
  if (job.source === "greenhouse" && /^\d+$/.test(id) &&
      (source.searchParams.get("gh_jid") === id || (path[0]?.toLowerCase() === board.toLowerCase() &&
        path.at(-2) === "jobs" && path.at(-1) === id &&
        ["boards.greenhouse.io","job-boards.greenhouse.io"].includes(source.hostname)))) {
    return `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}`;
  }
  if (path[0]?.toLowerCase() !== board.toLowerCase()) return null;
  if (job.source === "smartrecruiters" && /^\d+$/.test(id) && source.hostname === "jobs.smartrecruiters.com" &&
      (path[1] === id || path[1]?.startsWith(id+"-"))) return `https://api.smartrecruiters.com/v1/companies/${board}/postings/${id}`;
  if (path.at(-1) !== id) return null;
  if (job.source === "lever" && uuid.test(id)) {
    const origin = { "jobs.lever.co":"https://api.lever.co", "jobs.eu.lever.co":"https://api.eu.lever.co" }[source.hostname];
    if (origin) return `${origin}/v0/postings/${board}/${id}?mode=json`;
  }
  if (job.source === "ashby" && uuid.test(id) && source.hostname === "jobs.ashbyhq.com") {
    return `https://api.ashbyhq.com/posting-api/job-board/${board}`;
  }
  return null;
}

const samePosting = (value, source) => {
  const url = recruitmentUrl(value);
  if (!url || url.origin !== source?.origin || url.searchParams.get("gh_jid") !== source.searchParams.get("gh_jid")) return false;
  return url.pathname.replace(/\/(?:apply|application)\/?$|\/$/,"") === source.pathname.replace(/\/$/,"");
};

export function officialPostingRecord(job, payload) {
  if (job.source !== "ashby") return payload;
  return Array.isArray(payload?.jobs) ? payload.jobs.find(row => String(row.id || recruitmentUrl(row.jobUrl)?.pathname.split("/").at(-1)) === job.external_id.split(":")[1]) : undefined;
}

export function classifyOfficialVacancy(job, status, payload, now = new Date()) {
  if (status === 404 || status === 410) return job.source === "ashby" ? "unavailable" : "closed";
  if (status >= 300 && status < 400) return "conflicting";
  if (status !== 200 || !payload || typeof payload !== "object") return "unavailable";
  if (job.source==="teaching-vacancies") {
    const url = teachingPostingUrl(payload.url);
    const publication = teachingPublication(payload.datePosted);
    const deadline = officialDate(payload.validThrough);
    if (!url || url.href!==job.source_url || normalized(payload.hiringOrganization?.name)!==normalized(job.company)) return "conflicting";
    if (!publication || Date.parse(publication)>now.getTime() || !deadline || !payload.title) return "unavailable";
    return Date.parse(deadline)<=now.getTime() ? "closed" : "open";
  }
  const id = job.source === "jobtech" ? job.external_id : job.external_id.split(":")[1];
  const row = officialPostingRecord(job,payload);
  if (job.source === "ashby" && !row) {
    return Array.isArray(payload.jobs) && payload.jobs.length && !payload.nextPage ? "closed" : "unavailable";
  }
  const actualId = row.id || (job.source === "ashby" ? recruitmentUrl(row.jobUrl)?.pathname.split("/").at(-1) : null);
  if (String(actualId) !== id) return "conflicting";
  if (row.removed === true || row.isArchived === true || row.isListed === false ||
      /^(closed|archived|withdrawn|expired|unpublished)$/i.test(row.status || "")) return "closed";
  const source = recruitmentUrl(job.source_url);
  if (job.source === "jobtech") {
    if (row.removed !== false || !row.headline || !row.employer?.name) return "unavailable";
    if (normalized(job.company) !== normalized(row.employer.name) ||
        (row.webpage_url && !samePosting(row.webpage_url,source))) return "conflicting";
  } else {
    const listed = row.absolute_url || row.hostedUrl || row.jobUrl || row.postingUrl;
    if (!samePosting(listed,source) || !samePosting(row.applyUrl || row.apply_url || listed,source)) return "conflicting";
    if (!(row.title || row.text || row.name)) return "unavailable";
  }
  return "open";
}

function officialDate(value) {
  // Zone-less JobTech timestamps are handled by the Stockholm-aware importer.
  if (typeof value !== "string" || !/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function verifiedPostingEvidence(job,payload,now = new Date()) {
  const row = officialPostingRecord(job,payload);
  const published = job.source==="teaching-vacancies" ? teachingPublication(row.datePosted) :
    officialDate(row.first_published || row.publishedAt || row.releasedDate || row.publication_date);
  const deadline = officialDate(row.application_deadline || row.applicationDeadline || row.applicationDeadlineDate || (job.source==="teaching-vacancies" ? row.validThrough : null));
  const url = row.applyUrl || row.apply_url || row.absolute_url || row.hostedUrl || row.jobUrl || row.postingUrl ||
    row.webpage_url || (job.source==="teaching-vacancies" ? row.url : null) || job.source_url;
  return {
    publication:published && Date.parse(published)<=now.getTime() ? published : null,
    deadline, application:recruitmentUrl(url)?.href || null, canonical:canonicalRecruitmentUrl(url),
  };
}

export async function verifyNextVacancy(db, {source = null,jobId = null} = {}) {
  const { data,error } = await db.rpc("claim_official_job_verification",{p_provider:source,p_job_id:jobId});
  if (error) throw error;
  const job = data?.[0];
  if (!job) return { outcome:"idle" };
  let outcome = "unavailable";
  let evidence = null;
  const endpoint = officialVacancyRequest(job);
  if (endpoint) {
    try {
      const response = await fetch(endpoint, { headers:{Accept:"application/json"}, redirect:"manual",
        signal:AbortSignal.timeout(6500), cache:"no-store" });
      const payload = response.ok ? await response.json().catch(() => null) : null;
      outcome = classifyOfficialVacancy(job,response.status,payload);
      if (outcome === "open") {
        evidence = verifiedPostingEvidence(job,payload);
        if (evidence.deadline && Date.parse(evidence.deadline) <= Date.now()) outcome = "closed";
      }
      if (!response.ok) await response.body?.cancel();
    } catch { /* Temporary failures cannot extend freshness or close a vacancy. */ }
  }
  const completion = await db.rpc("finish_official_job_verification", { p_id:job.job_id,p_attempt:job.attempt_id,
    p_revision:job.updated_at,p_outcome:outcome,p_evidence:evidence });
  if (completion.error) throw completion.error;
  return { outcome:completion.data ? outcome : "stale", source:job.source };
}
