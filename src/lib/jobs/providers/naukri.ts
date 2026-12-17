import { fetchJson, makeNormalizedJob, sourceUrl } from "./provider-utils";
import type { NormalizedJob } from "../types";

export function configured() { return Boolean(process.env.NAUKRI_PARTNER_API_KEY && process.env.NAUKRI_PARTNER_FEED_URL); }

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const token = process.env.NAUKRI_PARTNER_API_KEY;
  const endpoint = process.env.NAUKRI_PARTNER_FEED_URL;
  if (!token || !endpoint) { console.warn("[jobs] Naukri skipped: no official partner feed/API key configured; no scraping is performed."); return []; }
  const data = await fetchJson(endpoint, { headers: { authorization: `Bearer ${token}` } }, "Naukri partner feed");
  const rows = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
  return rows.map((row: any) => makeNormalizedJob({ ...row, source: "naukri", sourceName: "Naukri", sourceUrl: sourceUrl(row.sourceUrl || row.url), externalId: String(row.externalId || row.id || "") })).filter(Boolean) as NormalizedJob[];
}
