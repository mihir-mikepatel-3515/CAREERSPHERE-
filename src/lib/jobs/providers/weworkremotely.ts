import { makeNormalizedJob, fetchText, sourceUrl, normalizeJobType } from "./provider-utils";
import type { JobSyncUnit, NormalizedJob } from "../types";

const DEFAULT_FEEDS = [
  "https://weworkremotely.com/remote-jobs.rss",
  "https://weworkremotely.com/categories/remote-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-design-jobs.rss",
  "https://weworkremotely.com/categories/remote-sales-and-marketing-jobs.rss",
];

function decode(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
function tag(block: string, name: string) {
  return decode(block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"))?.[1] || "");
}
function feeds() {
  return (process.env.WWR_RSS_FEED_URLS || DEFAULT_FEEDS.join(","))
    .split(",").map((value: string) => sourceUrl(value.trim()))
    .filter((value: string) => value.startsWith("https://"));
}

export function buildUnits() { return feeds().map((feed: string) => ({ feed })); }

export async function fetchJobs(unit: JobSyncUnit = { params: {} }): Promise<NormalizedJob[]> {
  const feed = sourceUrl(unit.params.feed);
  if (!feed || !feeds().includes(feed)) return [];
  const xml = await fetchText(feed, {}, "We Work Remotely official RSS");
  const output: NormalizedJob[] = [];
  for (const block of xml.match(/<item\b[\s\S]*?<\/item>/gi) || []) {
    const titleCompany = tag(block, "title");
    const split = titleCompany.split(/:\s*/);
    const link = sourceUrl(tag(block, "link"));
    const type = tag(block, "type");
    const expiry = tag(block, "expires_at");
    if (!link.startsWith("https://weworkremotely.com/remote-jobs/") ||
        !split[0] || !split[1] || !type || !tag(block, "pubDate") ||
        (expiry && !(Date.parse(expiry) > Date.now()))) continue;
    const job = makeNormalizedJob({
      title: split.slice(1).join(": ") || titleCompany,
      company: split[0],
      location: tag(block, "region") || "Remote",
      country: tag(block, "country") || "Location not specified",
      remote: true,
      jobType: normalizeJobType(type),
      category: tag(block, "category"),
      description: tag(block, "description"),
      postedAt: tag(block, "pubDate"),
      expiresAt: expiry || null,
      source: "weworkremotely",
      sourceName: "We Work Remotely",
      sourceUrl: link,
      externalId: link || tag(block, "guid"),
    });
    if (job) output.push(job);
  }
  return output;
}
