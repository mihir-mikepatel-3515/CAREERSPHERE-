import { makeNormalizedJob, fetchJson, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const rows = await fetchJson("https://remoteok.com/api", {
    headers: { "user-agent": "CareerSphereJobAggregator/1.0 contact: jobs@careersphere.local" },
  }, "RemoteOK");
  return (Array.isArray(rows) ? rows : []).filter((job: any) => job?.id).map((job: any) => makeNormalizedJob({
    title: job.position,
    company: job.company,
    companyLogo: sourceUrl(job.company_logo),
    location: job.location || "Remote",
    country: job.location || "Location not specified",
    remote: true,
    jobType: normalizeJobType(job.job_type),
    category: (job.tags || [])[0] || "Remote",
    skills: skillsFrom(job.tags),
    description: job.description,
    salaryMin: salaryValue(job.salary_min),
    salaryMax: salaryValue(job.salary_max),
    currency: "USD",
    postedAt: job.date,
    source: "remoteok",
    sourceName: "RemoteOK",
    sourceUrl: sourceUrl(job.url),
    externalId: String(job.id),
  })).filter(Boolean) as NormalizedJob[];
}
