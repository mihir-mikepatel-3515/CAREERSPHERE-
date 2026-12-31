import { normalized } from "./intelligence.mjs";
import { recruitmentUrl } from "./verification.mjs";

export function officialVacancyRequest(job) {
  const source = recruitmentUrl(job.source_url);
  if (!source) return null;
  if (job.source === "jobtech" && /^\d{5,20}$/.test(job.external_id) &&
      source.origin === "https://arbetsformedlingen.se" &&
      source.pathname === "/platsbanken/annonser/" + job.external_id) {
    return "https://jobsearch.api.jobtechdev.se/ad/" + job.external_id;
  }
  const [board,id,extra] = job.external_id.split(":");
  if (extra || !/^[a-z0-9_-]{1,70}$/i.test(board)) return null;
  const path = source.pathname.split("/").filter(Boolean);
  if (path[0] !== board || path.at(-1) !== id) return null;
  if (job.source === "greenhouse" && /^\d+$/.test(id) && path.at(-2) === "jobs" &&
      ["boards.greenhouse.io","job-boards.greenhouse.io"].includes(source.hostname)) {
    return `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}`;
  }
  if (job.source === "lever" && /^[0-9a-f-]{36}$/i.test(id)) {
    const origin = { "jobs.lever.co":"https://api.lever.co", "jobs.eu.lever.co":"https://api.eu.lever.co" }[source.hostname];
    if (origin) return `${origin}/v0/postings/${board}/${id}?mode=json`;
  }
  return null;
}

export function classifyOfficialVacancy(job, status, payload) {
  if (status === 404 || status === 410) return "closed";
  if (status >= 300 && status < 400) return "conflicting";
  if (status !== 200 || !payload || typeof payload !== "object") return "unavailable";
  const id = job.source === "jobtech" ? job.external_id : job.external_id.split(":")[1];
  if (String(payload.id) !== id) return "conflicting";
  if (payload.removed === true || payload.isArchived === true || payload.isListed === false ||
      /^(closed|archived|withdrawn|expired)$/i.test(payload.status || "")) return "closed";
  if (job.source === "jobtech") {
    if (payload.removed !== false || !payload.headline || !payload.employer?.name) return "unavailable";
    if (normalized(job.company) !== normalized(payload.employer.name)) return "conflicting";
  } else {
    const listed = recruitmentUrl(payload.absolute_url || payload.hostedUrl);
    const source = recruitmentUrl(job.source_url);
    if (!listed || listed.origin !== source?.origin || listed.pathname !== source.pathname) return "conflicting";
    if (!(payload.title || payload.text)) return "unavailable";
  }
  return "open";
}

export async function verifyNextVacancy(db) {
  const { data,error } = await db.rpc("claim_job_verification");
  if (error) throw error;
  const job = data?.[0];
  if (!job) return { outcome:"idle" };
  let outcome = "unavailable";
  const endpoint = officialVacancyRequest(job);
  if (endpoint) {
    try {
      const response = await fetch(endpoint, { headers:{Accept:"application/json"}, redirect:"manual",
        signal:AbortSignal.timeout(6500), cache:"no-store" });
      const payload = response.ok ? await response.json().catch(() => null) : null;
      outcome = classifyOfficialVacancy(job,response.status,payload);
      if (!response.ok) await response.body?.cancel();
    } catch { /* A temporary provider failure cannot extend freshness or close a vacancy. */ }
  }
  const completion = await db.rpc("finish_job_verification", { p_id:job.job_id,p_attempt:job.attempt_id,
    p_revision:job.updated_at,p_outcome:outcome });
  if (completion.error) throw completion.error;
  return { outcome:completion.data ? outcome : "stale", source:job.source };
}
