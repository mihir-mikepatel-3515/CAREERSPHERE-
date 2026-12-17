import { makeNormalizedJob, fetchJson, pageLimit, wait, sourceUrl, normalizeJobType, skillsFrom } from "./provider-utils";
import type { NormalizedJob } from "../types";

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const output: NormalizedJob[] = [];
  for (let page = 0; page < pageLimit(); page += 1) {
    const url = new URL("https://www.themuse.com/api/public/jobs");
    url.searchParams.set("page", String(page));
    url.searchParams.set("descending", "true");
    const body = await fetchJson(url.toString(), {}, "The Muse");
    const rows = Array.isArray(body?.results) ? body.results : [];
    output.push(...rows.map((job: any) => makeNormalizedJob({
      title: job.name,
      company: job.company?.name,
      companyLogo: sourceUrl(job.company?.refs?.logo),
      location: (job.locations || []).map((item: any) => item.name).join(", ") || "Not specified",
      country: (job.locations || []).map((item: any) => item.name).join(", "),
      remote: /remote/i.test(JSON.stringify(job.locations || [])),
      jobType: normalizeJobType(job.type),
      category: job.categories?.[0]?.name,
      skills: skillsFrom(job.categories?.map((item: any) => item.name)),
      description: job.contents,
      postedAt: job.publication_date,
      source: "themuse",
      sourceName: "The Muse",
      sourceUrl: sourceUrl(job.refs?.landing_page),
      externalId: String(job.id || ""),
    })).filter(Boolean) as NormalizedJob[]);
    if (!rows.length || rows.length < 20) break;
    await wait(400);
  }
  return output;
}
