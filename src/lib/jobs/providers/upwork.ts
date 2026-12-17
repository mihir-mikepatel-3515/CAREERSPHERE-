import { fetchJson, makeNormalizedJob, sourceUrl } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() { return Boolean(process.env.UPWORK_API_TOKEN && process.env.UPWORK_API_ENDPOINT); }

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const token = process.env.UPWORK_API_TOKEN;
  const endpoint = process.env.UPWORK_API_ENDPOINT;
  if (!token || !endpoint) { console.warn("[jobs] Upwork skipped: official API credentials are not configured."); return []; }
  const data = await fetchJson(endpoint, { headers: { authorization: `Bearer ${token}` } }, "Upwork official API");
  const rows = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data?.results) ? data.results : [];
  return rows.map((row: any) => makeNormalizedJob({ title: row.title, company: row.client?.name || "Upwork client", location: row.location?.country || "Remote", remote: true, jobType: "freelance", category: row.category || "Freelance", description: row.description, skills: row.skills || [], postedAt: row.createdAt || row.dateCreated, source: "upwork", sourceName: "Upwork", sourceUrl: sourceUrl(row.url || row.link), externalId: String(row.id || row.uid || "") })).filter(Boolean) as NormalizedJob[];
}
