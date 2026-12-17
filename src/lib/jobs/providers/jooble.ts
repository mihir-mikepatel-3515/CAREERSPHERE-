import { makeNormalizedJob, fetchJson, pageLimit, wait, sourceUrl, normalizeJobType, salaryValue, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const key = process.env.JOOBLE_API_KEY;
  if (!key) {
    console.warn("[jobs:jooble] skipped: set JOOBLE_API_KEY.");
    return [];
  }
  const keywords = (process.env.JOOBLE_SEARCH_QUERY || "software engineer,marketing,sales,finance,customer support,design,operations").split(",").map((x: string) => x.trim()).filter(Boolean);
  const locations = (process.env.JOOBLE_LOCATIONS || "India,United States,United Kingdom,Remote").split(",").map((x: string) => x.trim()).filter(Boolean);
  const output: NormalizedJob[] = [];
  for (const location of locations) {
    for (const keyword of keywords) {
      for (let page = 1; page <= pageLimit(); page += 1) {
        const body = await fetchJson(`https://jooble.org/api/${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ keywords: keyword, location, page }),
        }, "Jooble");
        const rows = Array.isArray(body?.jobs) ? body.jobs : [];
        output.push(...rows.map((job: any) => makeNormalizedJob({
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
        })).filter(Boolean) as NormalizedJob[]);
        if (!rows.length || rows.length < 20) break;
        await wait(500);
      }
    }
  }
  return output;
}
