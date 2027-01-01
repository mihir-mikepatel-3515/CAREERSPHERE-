import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { isJobEngineV4Enabled } from "@/lib/jobs/discovery-engine/pipeline.mjs";
import { readV4IndexedJobs, readV4WorkerState } from "@/lib/jobs/discovery-engine/v4-reader.mjs";
import { SCORING_VERSION } from "@/lib/jobs/intelligence.mjs";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user?.id) return jsonError("Candidate sign-in required.", 401);
  if (!isJobEngineV4Enabled()) {
    return jsonError("V4 job engine is disabled (rollback active).", 503);
  }

  const sp = new URL(request.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 30)));
  const offset = Math.max(0, Number(sp.get("offset") || 0));
  const filters = {
    query: sp.get("q") || "",
    country: sp.get("country") || "",
    state: sp.get("state") || "",
    city: sp.get("city") || "",
    remoteOnly: sp.get("remote") === "true",
    verifiedOnly: sp.get("verified") !== "false",
    freshOnly: sp.get("fresh") === "true",
  };

  const result = readV4IndexedJobs(filters);
  const state = readV4WorkerState();
  const paged = result.jobs.slice(offset, offset + limit).map(j => ({
    id: j.id,
    title: j.title,
    company: j.company,
    city: j.city || "",
    state: j.state || "",
    country: j.country || "",
    remote: Boolean(j.remote),
    source: j.source,
    verificationStatus: j.verification_status,
    postedAt: j.original_posted_at,
    lastVerifiedAt: j.last_verified_at,
    applyUrl: j.apply_url,
    canonicalUrl: j.canonical_url,
    skills: j.skills || [],
  }));

  return Response.json({
    success: true,
    engine: "v4-temporary-index",
    scoringVersion: SCORING_VERSION,
    total: result.total,
    offset,
    limit,
    jobs: paged,
    liveDiscovery: {
      active: Boolean(state?.workerHeartbeat),
      lastHeartbeat: state?.workerHeartbeat || null,
      operationalProviders: state?.operationalProviders ?? 0,
      totalProviders: state?.totalProviders ?? 0,
      tempStoreCount: state?.temporaryStorage?.count ?? 0,
    },
  }, { headers });
}
