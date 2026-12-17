import { makeNormalizedJob, fetchText, sourceUrl, normalizeJobType } from "./provider-utils";
import type { NormalizedJob } from "../types";

function decode(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function field(block: string, name: string) { return decode(block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"))?.[1] || ""); }

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const feeds = (process.env.JOB_RSS_FEED_URLS || "").split(",").map((value: string) => sourceUrl(value.trim())).filter(Boolean);
  const jobs: NormalizedJob[] = [];
  for (const feed of feeds) {
    const xml = await fetchText(feed, {}, "Configured RSS");
    for (const item of xml.match(/<(item|entry)\b[\s\S]*?<\/(item|entry)>/gi) || []) {
      const link = sourceUrl(field(item, "link") || item.match(/<link[^>]+href=["']([^"']+)/i)?.[1]);
      const title = field(item, "title");
      const job = makeNormalizedJob({ title, company: field(item, "author") || new URL(feed).hostname, location: "See listing", description: field(item, "description") || field(item, "summary"), postedAt: field(item, "pubDate") || field(item, "updated"), jobType: normalizeJobType(field(item, "category")), source: "rss", sourceName: new URL(feed).hostname, sourceUrl: link, externalId: link });
      if (job) jobs.push(job);
    }
  }
  return jobs;
}
