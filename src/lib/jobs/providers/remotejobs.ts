import { fetchJson, makeNormalizedJob, normalizeJobType } from "./provider-utils";
import type { JobSyncPage, JobSyncUnit, NormalizedJob } from "../types";

// One page per queue turn. The public API shares a 200 request/hour ceiling.
export async function fetchJobs(unit?: JobSyncUnit): Promise<JobSyncPage> {
  const offset = Number(unit?.cursor?.offset ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid RemoteJobs offset");
  const url = new URL("https://remotejobs.org/api/v1/jobs");
  url.searchParams.set("limit", "50");
  url.searchParams.set("offset", String(offset));
  const payload = await fetchJson(url.href, {}, "RemoteJobs.org");
  if (!Array.isArray(payload?.data) || payload.pagination?.offset !== offset) {
    throw new Error("Invalid RemoteJobs page");
  }

  const jobs: NormalizedJob[] = [];
  for (const row of payload.data) {
    // The current schema uses a single destination. Never drop a distinct application URL.
    if (!row?.id || !row.title || !row.company?.name || !row.posted_at ||
        !/^https:\/\/remotejobs\.org\/remote-jobs\/[^/?#]+/.test(row.url) ||
        row.apply_url !== row.url || !/^(full.time|part.time|contract|temporary|internship|freelance)$/i.test(row.type)) continue;
    const job = makeNormalizedJob({
      source: "remotejobs", sourceName: "RemoteJobs.org",
      sourceUrl: row.url, externalId: String(row.id),
      title: row.title, company: row.company.name, location: row.location || "Remote",
      remote: true, category: row.category?.name, jobType: normalizeJobType(row.type),
      description: row.description, postedAt: row.posted_at,
    });
    if (job && job.postedAt.getTime() <= Date.now()) jobs.push(job);
  }
  return {
    jobs, hasMore: payload.data.length > 0 && payload.pagination.has_more === true,
    cursor: { offset: offset + payload.data.length },
  };
}
