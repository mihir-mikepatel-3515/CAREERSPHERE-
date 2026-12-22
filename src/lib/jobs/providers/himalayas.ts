import { createHash } from "node:crypto";
import { fetchJson, makeNormalizedJob, normalizeJobType } from "./provider-utils";
import type { JobSyncPage, JobSyncUnit, NormalizedJob } from "../types";

// https://himalayas.app/terms section 113. Keep the supplied application link intact.
export async function fetchJobs(unit?: JobSyncUnit): Promise<JobSyncPage> {
  const cursor = unit?.cursor?.nextCursor;
  const url = new URL("https://himalayas.app/jobs/api?limit=20");
  if (typeof cursor === "string" && cursor) url.searchParams.set("cursor", cursor);
  const payload = await fetchJson(url.href, {}, "Himalayas");
  if (!Array.isArray(payload?.jobs)) throw new Error("Invalid Himalayas response");
  const jobs: NormalizedJob[] = [];
  for (const row of payload.jobs) {
    const link = row.applicationLink;
    if (!URL.canParse(link) || new URL(link).origin !== "https://himalayas.app") continue;
    const expiresAt = new Date(Number(row.expiryDate) * 1000);
    if (!(expiresAt.getTime() > Date.now())) continue;
    const places = Array.isArray(row.locationRestrictions) ? row.locationRestrictions : [];
    const zones = Array.isArray(row.timezoneRestrictions) ? row.timezoneRestrictions : [];
    const scope = [places.join(", "), zones.length ? "Time zones " + zones.join(", ") : ""].filter(Boolean).join(" · ");
    const job = makeNormalizedJob({
      title: row.title, company: row.companyName, remote: true,
      location: scope || "Remote · Check eligibility", country: places.length === 1 ? places[0] : "",
      category: row.parentCategories?.[0], jobType: normalizeJobType(row.employmentType),
      description: row.excerpt || row.description, postedAt: new Date(Number(row.pubDate) * 1000),
      expiresAt, source: "himalayas", sourceName: "Himalayas", sourceUrl: link,
      externalId: createHash("sha256").update(String(row.guid || link)).digest("hex"),
    });
    if (job) jobs.push(job);
  }
  const nextCursor = payload.nextCursor;
  if (nextCursor && (typeof nextCursor !== "string" || nextCursor === cursor)) {
    throw new Error("Invalid Himalayas pagination cursor");
  }
  return nextCursor && payload.jobs.length
    ? { jobs, hasMore: true, cursor: { nextCursor } }
    : { jobs, hasMore: false };
}
