import { makeNormalizedJob, fetchText, sourceUrl, normalizeJobType } from "./provider-utils";
import type { NormalizedJob } from "../types";

function decode(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

function tag(block: string, name: string) {
  return decode(block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"))?.[1] || "");
}

export async function fetchJobs(): Promise<NormalizedJob[]> {
  const feeds = (process.env.WWR_RSS_FEED_URLS || "https://weworkremotely.com/categories/remote-programming-jobs.rss,https://weworkremotely.com/categories/remote-design-jobs.rss,https://weworkremotely.com/categories/remote-sales-and-marketing-jobs.rss").split(",").map((x: string) => x.trim()).filter(Boolean);
  const output: NormalizedJob[] = [];
  for (const feed of feeds) {
    const url = sourceUrl(feed);
    if (!url) continue;
    const xml = await fetchText(url, {}, "We Work Remotely");
    for (const block of xml.match(/<item\b[\s\S]*?<\/item>/gi) || []) {
      const titleCompany = tag(block, "title");
      const split = titleCompany.split(/:\s*/);
      const link = sourceUrl(tag(block, "link"));
      const job = makeNormalizedJob({
        title: split.slice(1).join(": ") || titleCompany,
        company: split[0],
        location: "Remote",
        country: "Worldwide",
        remote: true,
        jobType: normalizeJobType(tag(block, "category")),
        category: tag(block, "category"),
        description: tag(block, "description"),
        postedAt: tag(block, "pubDate"),
        source: "weworkremotely",
        sourceName: "We Work Remotely",
        sourceUrl: link,
        externalId: link,
      });
      if (job) output.push(job);
    }
  }
  return output;
}
