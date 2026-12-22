import { fetchJson, makeNormalizedJob, normalizeJobType } from "./provider-utils";
import type { JobSyncPage, JobSyncUnit, NormalizedJob } from "../types";

// Public feed. Keep the credited Jobicy permalink, never infer an ATS URL.
export async function fetchJobs(unit?: JobSyncUnit): Promise<JobSyncPage> {
  const url = new URL("https://jobicy.com/api/v2/remote-jobs?count=50");
  const cursor = unit?.cursor?.nextCursor;
  if (typeof cursor === "string" && cursor) url.searchParams.set("cursor", cursor);
  const result = await fetchJson(url.href, {}, "Jobicy");
  if (!Array.isArray(result?.jobs)) throw new Error("Invalid Jobicy response");
  const jobs: NormalizedJob[] = [];
  for (const row of result.jobs) {
    if (!row?.id || !row.companyName || !row.jobTitle || !row.pubDate ||
        !URL.canParse(row.url) || new URL(row.url).origin !== "https://jobicy.com" ||
        !new URL(row.url).pathname.startsWith("/jobs/")) continue;
    const type = String(row.jobType?.[0] || "");
    if (!/full.time|part.time|freelance|contract|intern|temporary/i.test(type)) continue;
    const job = makeNormalizedJob({
      source: "jobicy", sourceName: "Jobicy", sourceUrl: row.url, externalId: String(row.id),
      title: row.jobTitle, company: row.companyName, description: row.jobDescription || row.jobExcerpt,
      remote: true, location: row.jobGeo || "Remote", jobType: normalizeJobType(type),
      category: row.jobIndustry?.[0], postedAt: row.pubDate, expiresAt: row.expiryDate || null,
    });
    if (job && (!job.expiresAt || job.expiresAt.getTime() > Date.now())) jobs.push(job);
  }
  const nextCursor = result.nextCursor;
  if (nextCursor && (typeof nextCursor !== "string" || nextCursor === cursor)) {
    throw new Error("Invalid Jobicy cursor");
  }
  return nextCursor && result.jobs.length ? { jobs, hasMore: true, cursor: { nextCursor } } : { jobs };
}
