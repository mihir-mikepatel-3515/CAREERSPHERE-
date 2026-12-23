import { fetchJson, makeNormalizedJob, normalizeJobType, salaryValue, skillsFrom, sourceUrl } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() {
  return Boolean(process.env.NCS_API_KEY && process.env.NCS_FEED_URL);
}

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const token = process.env.NCS_API_KEY;
  const endpoint = process.env.NCS_FEED_URL;
  if (!token || !endpoint) return [];
  const data = await fetchJson(endpoint, { headers: { authorization: `Bearer ${token}` } }, "National Career Service");
  const rows = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
  return rows
    .map((row: any) =>
      makeNormalizedJob({
        title: row.title || row.jobTitle,
        company: row.company || row.employerName || "National Career Service Employer",
        location: row.location || [row.city, row.district, row.state, "India"].filter(Boolean).join(", "),
        country: "India",
        remote: Boolean(row.remote || /\bremote\b/i.test(String(row.workMode || row.location || ""))),
        jobType: normalizeJobType(row.jobType || row.employmentType),
        category: row.category || row.industry || "Other",
        skills: skillsFrom(row.skills),
        description: row.description || row.snippet,
        salaryMin: salaryValue(row.salaryMin),
        salaryMax: salaryValue(row.salaryMax),
        currency: row.currency || "INR",
        postedAt: row.postedAt || row.createdAt,
        source: "ncs",
        sourceName: "National Career Service (NCS)",
        sourceUrl: sourceUrl(row.sourceUrl || row.url || row.applyUrl),
        externalId: String(row.externalId || row.id || ""),
      })
    )
    .filter(Boolean) as NormalizedJob[];
}
