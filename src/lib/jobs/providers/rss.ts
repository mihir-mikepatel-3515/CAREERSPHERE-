import { makeNormalizedJob, fetchText, sourceUrl, normalizeJobType } from "./provider-utils";
import type { JobSyncUnit, NormalizedJob } from "../types";

function decode(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function field(block: string, name: string) {
  return decode(block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"))?.[1] || "");
}
function configuredFeeds() {
  return (process.env.JOB_RSS_FEED_URLS || "").split(",")
    .map((value: string) => sourceUrl(value.trim()))
    .filter((feed: string) => {
      try {
        const url = new URL(feed);
        return url.protocol === "https:" && !["localhost", "127.0.0.1", "::1"].includes(url.hostname);
      } catch { return false; }
    });
}

export function configured() { return configuredFeeds().length > 0; }
export function buildUnits() { return configuredFeeds().map((feed: string) => ({ feed })); }

export async function fetchJobs(unit: JobSyncUnit = { params: {} }): Promise<NormalizedJob[]> {
  const feed = sourceUrl(unit.params.feed);
  if (!feed || !configuredFeeds().includes(feed)) return [];
  const feedName = new URL(feed).hostname;
  const xml = await fetchText(feed, {}, `Configured RSS (${feedName})`);
  const jobs: NormalizedJob[] = [];
  for (const item of xml.match(/<(item|entry)\b[\s\S]*?<\/(item|entry)>/gi) || []) {
    const link = sourceUrl(field(item, "link") || item.match(/<link[^>]+href=["']([^"']+)/i)?.[1]);
    const title = field(item, "title");
    const externalId = field(item, "guid") || field(item, "id") || link;
    const job = makeNormalizedJob({
      title,
      company: field(item, "author") || feedName,
      location: "See listing",
      description: field(item, "description") || field(item, "summary"),
      postedAt: field(item, "pubDate") || field(item, "updated") || field(item, "published"),
      jobType: normalizeJobType(field(item, "category")),
      source: "rss",
      sourceName: feedName,
      sourceUrl: link,
      externalId,
    });
    if (job) jobs.push(job);
  }
  return jobs;
}
