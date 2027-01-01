import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { isJobEngineV4Enabled } from "@/lib/jobs/discovery-engine/pipeline.mjs";
import { createTemporaryJobStore } from "@/lib/jobs/discovery-engine/storage.mjs";
import { SCORING_VERSION } from "@/lib/jobs/intelligence.mjs";

const headers = { "Cache-Control": "private, no-store" };
const CONTROL_PATH = resolve(".careersphere-temp/engine-control.json");
const STORE_PATH = resolve(".careersphere-temp/job-engine-store.json");
const actionSchema = z.object({ action: z.enum(["pause", "resume", "cleanup-expired"]) }).strict();

function readControl() {
  if (!existsSync(CONTROL_PATH)) return { paused: false, updatedAt: null, updatedBy: null };
  try { return JSON.parse(readFileSync(CONTROL_PATH, "utf8")); } catch { return { paused: false, updatedAt: null, updatedBy: null }; }
}

function writeControl(data) {
  mkdirSync(dirname(CONTROL_PATH), { recursive: true });
  const tmp = `${CONTROL_PATH}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  renameSync(tmp, CONTROL_PATH);
}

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
      control: readControl(),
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

export async function POST(request) {
  const admin = await getAdminSessionUser(request);
  if (!admin?.id) return jsonError("Administrator sign-in required.", 401);
  const limited = await enforceRateLimit(request, "admin-job-engine-control", { userId: admin.id, limit: 20, windowSeconds: 60 });
  if (limited) return limited;

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid engine action.", 400);

  const nowIso = new Date().toISOString();
  if (parsed.data.action === "pause" || parsed.data.action === "resume") {
    const next = { paused: parsed.data.action === "pause", updatedAt: nowIso, updatedBy: admin.id };
    writeControl(next);
    return Response.json({ success: true, control: next }, { headers });
  }

  const store = createTemporaryJobStore({ filePath: STORE_PATH });
  const removed = store.purgeExpired({ persist: true });
  return Response.json({ success: true, removed, temporaryStorage: store.metrics() }, { headers });
}
