import { makeNormalizedJob, fetchJson, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const params = new URLSearchParams({ limit: "100" });
  const body = await fetchJson(`https://remotive.com/api/remote-jobs?${params}`, {}, "Remotive");
  const rows = Array.isArray(body?.jobs) ? body.jobs : [];
  return rows.map((job: any) => makeNormalizedJob({
    title: job.title,
    company: job.company_name,
    companyLogo: sourceUrl(job.company_logo),
    location: job.candidate_required_location || "Remote",
    country: job.candidate_required_location || "Location not specified",
    remote: true,
    jobType: normalizeJobType(job.job_type),
    category: job.category,
    skills: skillsFrom(job.tags || job.category),
    description: job.description,
    salaryMin: salaryValue(job.salary_min),
    salaryMax: salaryValue(job.salary_max),
    currency: "",
    postedAt: job.publication_date,
    source: "remotive",
    sourceName: "Remotive",
    sourceUrl: sourceUrl(job.url),
    externalId: String(job.id || job.url || ""),
  })).filter(Boolean) as NormalizedJob[];
}
