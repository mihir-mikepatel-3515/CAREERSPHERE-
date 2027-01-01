import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { isJobEngineV4Enabled } from "@/lib/jobs/discovery-engine/pipeline.mjs";
import { SCORING_VERSION } from "@/lib/jobs/intelligence.mjs";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request) {
  const admin = await getAdminSessionUser(request);
  if (!admin?.id) return jsonError("Administrator sign-in required.", 401);
  const limited = await enforceRateLimit(request, "admin-job-engine", { userId: admin.id, limit: 30, windowSeconds: 60 });
  if (limited) return limited;

  try {
    const db = createSupabaseAdminClient();
    const cutoff30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const [total, active, expired, verified, fresh, india, gujarat, remote, missingDate] = await Promise.all([
      db.from("jobs").select("id", { count: "exact", head: true }),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active"),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "expired"),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]).gt("original_posted_at", cutoff30),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]).ilike("country", "%india%"),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]).ilike("state", "%gujarat%"),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]).eq("remote", true),
      db.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").is("original_posted_at", null),
    ]);

    let workerState = null;
    const statePath = resolve(".careersphere-temp/worker-state.json");
    if (existsSync(statePath)) {
      try { workerState = JSON.parse(readFileSync(statePath, "utf8")); } catch { workerState = null; }
    }

    return Response.json({
      success: true,
      featureFlagEnabled: isJobEngineV4Enabled(),
      scoringVersion: SCORING_VERSION,
      worker: workerState ? {
        mode: workerState.mode,
        pid: workerState.pid,
        heartbeat: workerState.workerHeartbeat,
        operationalProviders: workerState.operationalProviders,
        totalProviders: workerState.totalProviders,
        failureCount: workerState.failureCount,
        totalDiscovered: workerState.totalDiscovered,
        totalMerged: workerState.totalMerged,
        providers: workerState.providers || [],
      } : { status: "idle", operationalProviders: 0, totalProviders: 0, providers: [] },
      permanentStorage: {
        totalJobs: total.count ?? 0,
        activeJobs: active.count ?? 0,
        expiredJobs: expired.count ?? 0,
        verifiedActive: verified.count ?? 0,
        freshVerified30d: fresh.count ?? 0,
        indiaVerified: india.count ?? 0,
        gujaratVerified: gujarat.count ?? 0,
        remoteVerified: remote.count ?? 0,
        missingOriginalDate: missingDate.count ?? 0,
      },
      temporaryStorage: workerState?.temporaryStorage || {
        adapter: "local-durable-file-ttl",
        ttlHours: 72,
        estimatedMonthlyCostUsd: 0,
      },
      searchIndex: workerState?.searchIndex || {
        adapter: "local-memory-index",
        estimatedMonthlyCostUsd: 0,
      },
      infrastructure: {
        paidCloudServicesProvisioned: false,
        estimatedAddedMonthlyCostUsd: 0,
      },
    }, { headers });
  } catch {
    return jsonError("Unable to load job engine metrics.", 503);
  }
}
