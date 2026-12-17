import { makeNormalizedJob, fetchJson, pageLimit, wait, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

const COUNTRIES = (process.env.ADZUNA_COUNTRIES || "in,gb,us,ca,au").split(",").map((x: string) => x.trim().toLowerCase()).filter(Boolean);

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) {
    console.warn("[jobs:adzuna] skipped: set ADZUNA_APP_ID and ADZUNA_APP_KEY.");
    return [];
  }
  const output: NormalizedJob[] = [];
  for (const country of COUNTRIES) {
    for (let page = 1; page <= pageLimit(); page += 1) {
      const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/${page}`);
      url.searchParams.set("app_id", appId);
      url.searchParams.set("app_key", appKey);
      url.searchParams.set("results_per_page", "50");
      url.searchParams.set("sort_by", "date");
      const body = await fetchJson(url.toString(), {}, "Adzuna");
      const rows = Array.isArray(body?.results) ? body.results : [];
      output.push(...rows.map((job: any) => makeNormalizedJob({
        title: job.title,
        company: job.company?.display_name,
        location: job.location?.display_name,
        country: country.toUpperCase(),
        remote: /remote|work from home/i.test(`${job.title} ${job.location?.display_name}`),
        jobType: normalizeJobType(job.contract_type || job.contract_time),
        category: job.category?.label,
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
      })).filter(Boolean) as NormalizedJob[]);
      if (!rows.length || rows.length < 50) break;
      await wait(350);
    }
  }
  return output;
}
