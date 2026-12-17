import { fetchJson, makeNormalizedJob, sourceUrl, salaryValue } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() { return Boolean(process.env.FREELANCER_API_TOKEN && process.env.FREELANCER_API_ENDPOINT); }

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const token = process.env.FREELANCER_API_TOKEN;
  const endpoint = process.env.FREELANCER_API_ENDPOINT;
  if (!token || !endpoint) { console.warn("[jobs] Freelancer skipped: official API token and endpoint are not configured."); return []; }
  const data = await fetchJson(endpoint, { headers: { authorization: `Bearer ${token}` } }, "Freelancer official API");
  const rows = Array.isArray(data?.result?.projects) ? data.result.projects : Array.isArray(data?.projects) ? data.projects : [];
  return rows.map((row: any) => makeNormalizedJob({ title: row.title, company: row.owner?.username || "Freelance client", location: row.location?.country || "Remote", remote: true, jobType: "freelance", category: row.seo_url || "Freelance", description: row.preview_description || row.description, skills: row.jobs?.map((x: any) => x.name) || [], salaryMin: salaryValue(row.budget?.minimum), salaryMax: salaryValue(row.budget?.maximum), currency: row.currency?.code || "", postedAt: row.submitdate, source: "freelancer", sourceName: "Freelancer", sourceUrl: sourceUrl(row.seo_url, endpoint), externalId: String(row.id || "") })).filter(Boolean) as NormalizedJob[];
}
