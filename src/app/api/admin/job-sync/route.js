import { z } from "zod";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { JOB_PROVIDERS, enqueueSyncQueue, processSyncQueue, syncJobs, syncMinimumMinutes } from "@/lib/jobs/sync";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { recruitmentUrl } from "@/lib/jobs/verification.mjs";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const SCHEDULE_KEY = "__schedule__";
const ALLOWED_INTERVALS = [1, 5, 15, 30, 60];

const DEFAULT_SCHEDULE = {
  enabled: true,
  paused: false,
  intervalMinutes: 30,
  lastSyncAt: null,
  nextSyncAt: null,
};

const scheduleSchema = z.object({
  enabled: z.boolean().optional(),
  paused: z.boolean().optional(),
  intervalMinutes: z.number().int().refine((v) => ALLOWED_INTERVALS.includes(v), {
    message: "Interval must be 1, 5, 15, 30, or 60 minutes.",
  }).optional(),
}).strict();

function normalizeSchedule(row, latestLogTime = null) {
  const cfg = row?.config && typeof row.config === "object" ? row.config : {};
  const enabled = typeof row?.enabled === "boolean" ? row.enabled : DEFAULT_SCHEDULE.enabled;
  const paused = typeof cfg.paused === "boolean" ? cfg.paused : DEFAULT_SCHEDULE.paused;
  const intervalMinutes = ALLOWED_INTERVALS.includes(cfg.intervalMinutes)
    ? cfg.intervalMinutes
    : DEFAULT_SCHEDULE.intervalMinutes;
  const lastSyncAt = latestLogTime || cfg.lastSyncAt || null;
  const nextSyncAt = enabled && !paused
    ? new Date(cfg.lastDispatchAt ? Date.parse(cfg.lastDispatchAt) + intervalMinutes * 60_000 : Date.now()).toISOString()
    : null;
  return { enabled, paused, intervalMinutes, lastSyncAt, nextSyncAt };
}

async function requireAdmin(request) {
  const user = await getAdminSessionUser(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  try {
    const supabase = createSupabaseAdminClient();
    const [jobCount, logsResult, settingsResult, queueResult] = await Promise.all([
      supabase.from("jobs").select("id", { count: "estimated", head: true }),
      supabase.from("sync_logs").select("id,provider,fetched,inserted,updated,failed,duration_ms,status,error_messages,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("provider_settings").select("*"),
      supabase.from("sync_queue").select("id,provider,status,params,cursor,attempts,last_error,run_after,created_at").order("created_at", { ascending: false }).limit(5000),
    ]);
    const queryError = jobCount.error || logsResult.error || settingsResult.error || queueResult.error;
    if (queryError) throw queryError;
    const settings = new Map((settingsResult.data || []).map((item) => [item.provider, item]));
    const queueByProvider = new Map();
    for (const item of queueResult.data || []) {
      const current = queueByProvider.get(item.provider) || { queued: 0, processing: 0, failed: 0, complete: 0 };
      current[item.status] = (current[item.status] || 0) + 1;
      queueByProvider.set(item.provider, current);
    }
    const latestLogByProvider = new Map();
    for (const item of logsResult.data || []) {
      if (!latestLogByProvider.has(item.provider)) latestLogByProvider.set(item.provider, item);
    }
    const sourceCountResults = await Promise.all(JOB_PROVIDERS.map(({ id }) =>
      supabase.from("jobs").select("id", { count: "estimated", head: true }).eq("source", id).eq("status", "active")
    ));
    const sourceTotals = Object.fromEntries(JOB_PROVIDERS.map(({ id }, index) => {
      if (sourceCountResults[index].error) throw sourceCountResults[index].error;
      return [id, sourceCountResults[index].count || 0];
    }));
    const latestOverall = logsResult.data?.[0]?.created_at || null;
    const schedule = normalizeSchedule(settings.get(SCHEDULE_KEY), latestOverall);

    return Response.json({
      success: true,
      total: jobCount.count || 0,
      schedule,
      sourceTotals,
      queue: Array.from(queueByProvider, ([provider, counts]) => ({ provider, ...counts })),
      logs: (logsResult.data || []).map((item) => ({ ...item, createdAt: item.created_at, durationMs: item.duration_ms, errors: item.error_messages })),
      providers: JOB_PROVIDERS.map(({ id, name, configured }) => ({
        id,
        name,
        enabled: settings.get(id)?.enabled !== false,
        configured: configured?.() !== false,
        minimumIntervalMinutes: syncMinimumMinutes(id),
        intervalMinutes: settings.get(id)?.config?.intervalMinutes ?? null,
        lastRun: latestLogByProvider.get(id)?.created_at || null,
        queue: queueByProvider.get(id) || { queued: 0, processing: 0, failed: 0, complete: 0 },
        lastResult: latestLogByProvider.get(id) || null,
      })),
    });
  } catch (error) {
    console.error("Job sync dashboard failed:", error);
    return jsonError("Supabase job sync data is unavailable. Apply the job sync migrations and configure a server-only Supabase key.", 503);
  }
}

export async function PUT(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const parsed = scheduleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid job synchronization schedule settings.", 400);

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("update_job_sync_settings", {
      p_provider: SCHEDULE_KEY,
      p_patch: parsed.data,
    }).single();
    if (error) throw error;
    const { data: latest } = await supabase.from("sync_logs").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle();
    return Response.json({ success: true, schedule: normalizeSchedule(data, latest?.created_at) });
  } catch (error) {
    console.error("Job sync schedule save failed:", error);
    return jsonError("Unable to save schedule settings. Apply the job synchronization migrations.", 503);
  }
}

export async function PATCH(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const parsed = z.object({
    provider: z.string().min(1),
    enabled: z.boolean().optional(),
    intervalMinutes: z.number().int().min(15).max(10080).nullable().optional(),
  }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success || !JOB_PROVIDERS.some(item => item.id === parsed.data.provider)) {
    return jsonError("Invalid provider setting.", 400);
  }
  const { provider, ...patch } = parsed.data;
  if (patch.intervalMinutes != null && patch.intervalMinutes < syncMinimumMinutes(provider)) {
    return jsonError("Interval is below the minimum for this provider.", 400);
  }
  try {
    const { error } = await createSupabaseAdminClient().rpc("update_job_sync_settings", {
      p_provider: provider,
      p_patch: patch,
    });
    if (error) throw error;
    return Response.json({ success: true });
  } catch (error) {
    console.error("Provider setting update failed:", error);
    return jsonError("Unable to update provider setting.", 503);
  }
}

export async function POST(request) {
  const administrator = await requireAdmin(request);
  if (!administrator) return jsonError("Administrator sign-in required.", 401);
  const body = await request.json().catch(() => ({}));
  const action = body?.action || "enqueue-and-run";
  const providerIds = body?.providers;
  if (providerIds != null && (!Array.isArray(providerIds) ||
    providerIds.some(id => !JOB_PROVIDERS.some(provider => provider.id === id)))) {
    return jsonError("Invalid provider selection.", 400);
  }
  if (action === "probe") {
    if (providerIds?.length !== 1) return jsonError("Choose one provider to check.",400);
    const provider = JOB_PROVIDERS.find(item => item.id === providerIds[0]);
    const headers = {"Cache-Control":"private, no-store"};
    const result = (status,fields = {}) => Response.json({provider:provider.id,status,...fields},{headers});
    if (provider.configured?.() === false) return result("not-configured");
    const restricted = await enforceRateLimit(request,`job-feed-probe-${provider.id}`,{
      userId:administrator.id,limit:1,windowSeconds:60*syncMinimumMinutes(provider.id),
    });
    if (restricted) return restricted;
    try {
      const params = (provider.buildUnits?.() || [{}])[0];
      if (!params) return result("not-configured");
      const response = await provider.fetchJobs({params,cursor:{}});
      const jobs = Array.isArray(response) ? response : response.jobs || [];
      const valid = jobs.filter(job => job.company && job.title && job.externalId &&
        recruitmentUrl(job.sourceUrl) && recruitmentUrl(job.applyUrl || job.sourceUrl));
      return result(!jobs.length ? "empty" : valid.length ? "reachable" : "invalid",
        {received:jobs.length,valid:valid.length});
    } catch (error) {
      return result(error?.status === 429 ? "rate-limited" : "unavailable",
        { ...(Number.isInteger(error?.status) ? { upstreamStatus:error.status } : {}) });
    }
  }
  try {
    const supabase = createSupabaseAdminClient();
    if (action === "pause" || action === "resume") {
      const paused = action === "pause";
      const { error } = await supabase.rpc("update_job_sync_settings", {
        p_provider: SCHEDULE_KEY,
        p_patch: { paused },
      });
      if (error) throw error;
      return Response.json({ success: true, paused });
    }
    if (action === "enqueue") return Response.json({ success: true, ...(await enqueueSyncQueue({ providerIds })) });
    if (action === "retry-failed") {
      const { data, error } = await supabase.from("sync_queue").update({ status: "queued", attempts: 0, last_error: null, run_after: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("status", "failed").select("id");
      if (error) throw error;
      return Response.json({ success: true, retried: data?.length || 0 });
    }
    if (action === "next-batch") return Response.json({ success: true, ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000, providerIds })) });
    if (action !== "enqueue-and-run" && action !== "fetch-now") return jsonError("Unknown job sync action.", 400);
    return Response.json({ success: true, ...(await syncJobs({ maxItems: 2, providerIds })) });
  } catch (error) {
    console.error("Admin job sync failed:", error);
    return jsonError("Job sync could not complete. Check Supabase configuration and queue migrations.", 503);
  }
}
