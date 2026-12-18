import { connection } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { buildSearchRpcArgs } from "@/lib/jobs/search-core.mjs";
import {
  buildKeywordSuggestionGroups,
  buildLocationSuggestionGroups,
} from "@/lib/jobs/suggestion-taxonomy.mjs";

const querySchema = z.object({
  type: z.enum(["keyword", "location"]),
  q: z.string().trim().max(80).default(""),
});

export async function GET(request) {
  await connection();
  const limited = await enforceRateLimit(request, "public-job-suggestions", {
    limit: 90,
    windowSeconds: 60,
  });
  if (limited) return limited;

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) {
    return Response.json({ success: false, message: "Invalid suggestion query." }, { status: 400 });
  }

  const { type, q } = parsed.data;
  if (type === "location") {
    return Response.json({
      success: true,
      groups: buildLocationSuggestionGroups(q),
    });
  }
  if (q.length < 2) {
    return Response.json({ success: true, groups: [] });
  }

  let companies = [];
  let partial = false;
  let warning = "";
  if (getSupabasePublicConfig()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc(
        "search_jobs",
        buildSearchRpcArgs({ q, sort: "relevance" }, null, 60)
      );
      if (error) throw error;
      companies = (Array.isArray(data?.jobs) ? data.jobs : [])
        .map((job) => job.company)
        .filter((company) => typeof company === "string" && company.toLowerCase().includes(q.toLowerCase()));
    } catch (error) {
      console.error("Company suggestions are unavailable:", error);
      partial = true;
      warning = "Company suggestions are temporarily unavailable.";
    }
  } else {
    partial = true;
    warning = "Company suggestions require the job catalog to be configured.";
  }

  return Response.json({
    success: true,
    groups: buildKeywordSuggestionGroups(q, companies),
    partial,
    ...(warning ? { warning } : {}),
  });
}
