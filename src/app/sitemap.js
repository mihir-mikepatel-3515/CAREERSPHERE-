import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";

const PUBLIC_PATHS = ["", "/jobs", "/about", "/contact", "/privacy", "/terms", "/resources", "/resume-examples", "/cover-letter-examples", "/templates"];

function getSiteUrl() {
  const configured = process.env.CAREERSPHERE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://careersphere.example";
  return configured.startsWith("http") ? configured.replace(/\/$/, "") : `https://${configured.replace(/\/$/, "")}`;
}

export default async function sitemap() {
  "use cache";
  cacheLife("hours");

  const siteUrl = getSiteUrl();
  const staticEntries = PUBLIC_PATHS.map((path) => ({ url: `${siteUrl}${path}`, changeFrequency: path === "/jobs" ? "hourly" : "weekly", priority: path === "" ? 1 : path === "/jobs" ? 0.9 : 0.5 }));
  const config = getSupabasePublicConfig();
  if (!config) return staticEntries;

  try {
    const supabase = createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await supabase.from("jobs").select("id,updated_at,posted_at").eq("status", "active").order("posted_at", { ascending: false }).limit(1000);
    return [
      ...staticEntries,
      ...(data || []).map((job) => ({ url: `${siteUrl}/jobs/${job.id}`, lastModified: job.updated_at || job.posted_at, changeFrequency: "daily", priority: 0.7 })),
    ];
  } catch {
    return staticEntries;
  }
}
