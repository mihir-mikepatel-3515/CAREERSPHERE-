import { fetchJson, makeNormalizedJob } from "./provider-utils";
import type { JobSyncPage, JobSyncUnit, NormalizedJob } from "../types";

// Arbetsförmedlingen JobSearch (CC0). Import only published Platsbanken ads.
const pageSize = 100;
const windowSize = 2000;

function stockholmDate(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(value)) return new Date(value);
  const guess = Date.parse(value + "Z");
  if (!Number.isFinite(guess)) return new Date(NaN);
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "medium",
  });
  const local = Date.parse(formatter.format(guess).replace(" ", "T") + "Z");
  return new Date(guess - (local - guess));
}

export async function fetchJobs(unit?: JobSyncUnit): Promise<JobSyncPage> {
  const offset = Number(unit?.cursor?.offset ?? 0);
  if (!Number.isInteger(offset) || offset < 0 || offset >= windowSize) throw new Error("Invalid JobSearch offset");
  const url = new URL("https://jobsearch.api.jobtechdev.se/search");
  url.searchParams.set("limit", String(pageSize));
  url.searchParams.set("offset", String(offset));
  const result = await fetchJson(url.href, {}, "JobSearch");
  if (!Array.isArray(result?.hits)) throw new Error("Invalid JobSearch response");
  const jobs: NormalizedJob[] = [];
  for (const row of result.hits) {
    if (row?.removed || !row?.headline || !row.employer?.name || !row.publication_date ||
        !/^\d+$/.test(row.id) || row.webpage_url !== `https://arbetsformedlingen.se/platsbanken/annonser/${row.id}`) continue;
    const hours = row.working_hours_type?.label;
    if (hours !== "Heltid" && hours !== "Deltid") continue;
    const address = row.workplace_address;
    const country = address?.country === "Sverige" ? "Sweden" : address?.country || "";
    const end = row.application_deadline || row.last_publication_date;
    const job = makeNormalizedJob({
      source: "jobtech", sourceName: "Arbetsförmedlingen", sourceUrl: row.webpage_url,
      externalId: String(row.id), title: row.headline, company: row.employer.name,
      location: [address?.city || address?.municipality, country].filter(Boolean).join(", "),
      country, remote: row.workplace_model?.label === "Distansarbete",
      jobType: hours === "Deltid" ? "part-time" : "full-time",
      category: row.occupation_field?.label, description: row.description?.text,
      postedAt: stockholmDate(row.publication_date), expiresAt: end ? stockholmDate(end) : null,
    });
    if (job && (!job.expiresAt || job.expiresAt.getTime() > Date.now())) jobs.push({ ...job, originalPostedAt: stockholmDate(row.publication_date),
      workplace: job.remote ? "remote" : undefined,
      postalCode:address?.postcode ? String(address.postcode).trim() : undefined,
      originalLanguage: /\b(?:och|att|dig|från|är|ett|till)\b[\s\S]*\b(?:och|att|dig|från|är|ett|till)\b/i.test(job.description) ? "sv" : undefined });
  }
  const next = offset + result.hits.length;
  const hasMore = result.hits.length === pageSize && next < Math.min(windowSize, result.total?.value ?? windowSize);
  return { jobs, hasMore, cursor: { offset: next } };
}
