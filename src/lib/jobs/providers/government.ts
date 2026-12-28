import { fetchJson, makeNormalizedJob, normalizeJobType, salaryValue, skillsFrom, sourceUrl } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() {
  return Boolean(process.env.GOV_JOBS_FEED_URL);
}

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const endpoint = process.env.GOV_JOBS_FEED_URL;
  if (!endpoint) return [];
  const token = process.env.GOV_JOBS_API_KEY;
  const data = await fetchJson(
    endpoint,
    token ? { headers: { authorization: `Bearer ${token}` } } : {},
    "Government Employment Portal"
  );
  const rows = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
  return rows
    .map((row: any) => {
      const job=makeNormalizedJob({
        title: row.title || row.postName,
        company: row.company || row.department || "Government of India / Gujarat",
        location: row.location || [row.city, row.state, "India"].filter(Boolean).join(", "),
        country: "India",
        remote: false,
        jobType: normalizeJobType(row.jobType || "full-time"),
        category: row.category || "Government",
        skills: skillsFrom(row.skills),
        description: row.description || row.snippet,
        salaryMin: salaryValue(row.salaryMin),
        salaryMax: salaryValue(row.salaryMax),
        currency: row.currency || "INR",
        postedAt: row.postedAt || row.createdAt,
        expiresAt: row.expiresAt || row.lastDate,
        source: "government",
        sourceName: "Government Employment Portal",
        sourceUrl: sourceUrl(row.sourceUrl || row.url || row.applyUrl),
        externalId: String(row.externalId || row.id || ""),
      });
      if(!job)return null;
      return Object.assign(job,{recruitment:{
        advertisement:row.advertisementNumber, vacancies:row.vacancies, education:row.education,
        age:row.ageLimit,fees:row.applicationFee,notification:sourceUrl(row.notificationUrl),
        apply:sourceUrl(row.applyUrl),instructions:row.instructions
      }});
    })
    .filter(Boolean) as NormalizedJob[];
}
