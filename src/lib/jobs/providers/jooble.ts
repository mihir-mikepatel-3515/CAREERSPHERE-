import { makeNormalizedJob, fetchJson, pageLimit, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { JobSyncUnit, NormalizedJob } from "../types";

const KEYWORDS = (process.env.JOOBLE_SEARCH_QUERY || "software engineer,manufacturing,engineering,pharmacy,accounting,sales,healthcare,education,logistics,iti technician,diploma engineer,data analyst,operations")
  .split(",").map((value: string) => value.trim()).filter(Boolean);
const LOCATIONS = (process.env.JOOBLE_LOCATIONS || "Ahmedabad, Gujarat,Surat, Gujarat,Vadodara, Gujarat,Rajkot, Gujarat,Gandhinagar, Gujarat,Vapi, Gujarat,Bharuch, Gujarat,Navsari, Gujarat,Anand, Gujarat,Bhavnagar, Gujarat,Jamnagar, Gujarat,India,Remote")
  .split(",").map((value: string) => value.trim()).filter(Boolean);

export function configured() {
  return Boolean(process.env.JOOBLE_API_KEY);
}

export function buildUnits() {
  if (!configured()) return [];
  return LOCATIONS.flatMap((location: string) =>
    KEYWORDS.map((keyword: string) => ({ location, keyword }))
  );
}

export async function fetchJobs(unit: JobSyncUnit = { params: {} }): Promise<{ jobs: NormalizedJob[]; cursor?: Record<string, number>; hasMore: boolean }> {
  const key = process.env.JOOBLE_API_KEY;
  if (!key) return { jobs: [], hasMore: false };
  const location = String(unit.params.location || LOCATIONS[0] || "Remote");
  const keyword = String(unit.params.keyword || KEYWORDS[0] || "software engineer");
  const page = Math.max(1, Number(unit.cursor?.page) || 1);
  if (page > pageLimit()) return { jobs: [], hasMore: false };

  const body = await fetchJson(`https://jooble.org/api/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ keywords: keyword, location, page }),
  }, "Jooble");
  const rows = Array.isArray(body?.jobs) ? body.jobs : [];
  const jobs = rows.map((job: any) => makeNormalizedJob({
    title: job.title,
    company: job.company,
    location: job.location,
    country: location,
    remote: /remote/i.test(`${job.location} ${job.title}`),
    jobType: normalizeJobType(job.type),
    category: keyword,
    skills: skillsFrom(job.skills || keyword),
    description: job.snippet,
    salaryMin: salaryValue(job.salary_min),
    salaryMax: salaryValue(job.salary_max),
    currency: job.currency || "",
    postedAt: job.updated || job.created,
    source: "jooble",
    sourceName: "Jooble",
    sourceUrl: sourceUrl(job.link),
    externalId: String(job.id || job.link || ""),
  })).filter(Boolean) as NormalizedJob[];
  const hasMore = rows.length >= 20 && page < pageLimit();
  return { jobs, hasMore, cursor: hasMore ? { page: page + 1 } : undefined };
}
