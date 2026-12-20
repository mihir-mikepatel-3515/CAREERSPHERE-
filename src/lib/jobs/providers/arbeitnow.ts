import { makeNormalizedJob, fetchJson, pageLimit, wait, sourceUrl, normalizeJobType, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

export async function fetchJobs(): Promise<NormalizedJob[]> {
  let next = "https://www.arbeitnow.com/api/job-board-api";
  const output: NormalizedJob[] = [];
  for (let page = 0; page < pageLimit() && next; page += 1) {
    const body = await fetchJson(next, {}, "Arbeitnow");
    const rows = Array.isArray(body?.data) ? body.data : [];
    output.push(...rows.map((job: any) => makeNormalizedJob({
      title: job.title,
      company: job.company_name,
      location: job.location || "Remote",
      country: job.location || "Location not specified",
      remote: Boolean(job.remote),
      jobType: normalizeJobType(job.job_types?.[0]),
      category: job.tags?.[0] || "Other",
      skills: skillsFrom(job.tags),
      description: job.description,
      postedAt: new Date(Number(job.created_at) * 1000),
      source: "arbeitnow",
      sourceName: "Arbeitnow",
      sourceUrl: sourceUrl(job.url),
      externalId: String(job.slug || job.url || ""),
    })).filter(Boolean) as NormalizedJob[]);
    next = sourceUrl(body?.links?.next);
    if (next && new URL(next).origin !== "https://www.arbeitnow.com") break;
    if (next) await wait(300);
  }
  return output;
}
