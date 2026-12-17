import { makeNormalizedJob, fetchJson, pageLimit, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { JobProvider, JobSyncUnit, NormalizedJob } from "../types";

const COUNTRIES = (process.env.ADZUNA_COUNTRIES || "in,gb,us,ca,au")
  .split(",").map((value: string) => value.trim().toLowerCase()).filter(Boolean);
const CATEGORIES = (process.env.ADZUNA_CATEGORIES || "it-jobs,sales-jobs,accounting-finance-jobs,engineering-jobs,healthcare-nursing-jobs,teaching-jobs,hospitality-catering-jobs,trade-construction-jobs,logistics-warehouse-jobs,admin-jobs")
  .split(",").map((value: string) => value.trim()).filter(Boolean);

export function configured() {
  return Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
}

export function buildUnits() {
  if (!configured()) return [];
  return COUNTRIES.flatMap((country: string) =>
    CATEGORIES.map((category: string) => ({ country, category }))
  );
}

export async function fetchJobs(unit: JobSyncUnit = { params: {} }): Promise<{ jobs: NormalizedJob[]; cursor?: Record<string, number>; hasMore: boolean }> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return { jobs: [], hasMore: false };
  const country = String(unit.params.country || COUNTRIES[0] || "us").toLowerCase();
  const category = String(unit.params.category || CATEGORIES[0] || "it-jobs");
  const page = Math.max(1, Number(unit.cursor?.page) || 1);
  if (page > pageLimit()) return { jobs: [], hasMore: false };

  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(country)}/search/${page}`);
  url.searchParams.set("app_id", appId);
  url.searchParams.set("app_key", appKey);
  url.searchParams.set("results_per_page", "50");
  url.searchParams.set("sort_by", "date");
  url.searchParams.set("category", category);
  const body = await fetchJson(url.toString(), {}, "Adzuna");
  const rows = Array.isArray(body?.results) ? body.results : [];
  const jobs = rows.map((job: any) => makeNormalizedJob({
    title: job.title,
    company: job.company?.display_name,
    location: job.location?.display_name,
    country: country.toUpperCase(),
    remote: /remote|work from home/i.test(`${job.title} ${job.location?.display_name}`),
    jobType: normalizeJobType(job.contract_type || job.contract_time),
    category: job.category?.label || category,
    skills: skillsFrom(job.skills || job.category?.label),
    description: job.description,
    salaryMin: salaryValue(job.salary_min),
    salaryMax: salaryValue(job.salary_max),
    currency: country === "in" ? "INR" : "",
    postedAt: job.created,
    source: "adzuna",
    sourceName: "Adzuna",
    sourceUrl: sourceUrl(job.redirect_url),
    externalId: String(job.id || ""),
  })).filter(Boolean) as NormalizedJob[];
  const hasMore = rows.length >= 50 && page < pageLimit();
  return { jobs, hasMore, cursor: hasMore ? { page: page + 1 } : undefined };
}
