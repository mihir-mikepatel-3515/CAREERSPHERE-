import { fetchJson, makeNormalizedJob, normalizeJobType, salaryValue, skillsFrom, sourceUrl } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() {
  return Boolean(process.env.ANUBANDHAM_API_KEY && process.env.ANUBANDHAM_FEED_URL);
}

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const token = process.env.ANUBANDHAM_API_KEY;
  const endpoint = process.env.ANUBANDHAM_FEED_URL;
  if (!token || !endpoint) return [];
  const data = await fetchJson(endpoint, { headers: { authorization: `Bearer ${token}` } }, "Anubandham Gujarat");
  const rows = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
  return rows
    .map((row: any) =>
      makeNormalizedJob({
        title: row.title || row.jobTitle,
        company: row.company || row.employerName || "Gujarat Employer",
        location: row.location || [row.city, row.district, "Gujarat", "India"].filter(Boolean).join(", "),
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
        source: "anubandham",
        sourceName: "Anubandham Gujarat",
        sourceUrl: sourceUrl(row.sourceUrl || row.url || row.applyUrl),
        externalId: String(row.externalId || row.id || ""),
      })
    )
    .filter(Boolean) as NormalizedJob[];
}
