import { z } from "zod";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { JOB_PROVIDERS, enqueueSyncQueue, processSyncQueue, syncJobs } from "@/lib/jobs/sync";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const SCHEDULE_KEY = "__schedule__";
const ALLOWED_INTERVALS = [1, 5, 15, 30, 60];

const DEFAULT_SCHEDULE = {
  enabled: true,
  paused: false,
  intervalMinutes: 30,
  liveMode: false,
  lastSyncAt: null,
  nextSyncAt: null,
};

const scheduleSchema = z.object({
  enabled: z.boolean().optional(),
  paused: z.boolean().optional(),
  intervalMinutes: z.number().int().refine((v) => ALLOWED_INTERVALS.includes(v), {
    message: "Interval must be 1, 5, 15, 30, or 60 minutes.",
  }).optional(),
  liveMode: z.boolean().optional(),
}).strict();

function normalizeSchedule(row, latestLogTime = null) {
  const cfg = row?.config && typeof row.config === "object" ? row.config : {};
  const enabled = typeof row?.enabled === "boolean" ? row.enabled : DEFAULT_SCHEDULE.enabled;
  const paused = typeof cfg.paused === "boolean" ? cfg.paused : DEFAULT_SCHEDULE.paused;
  const intervalMinutes = ALLOWED_INTERVALS.includes(cfg.intervalMinutes)
    ? cfg.intervalMinutes
    : DEFAULT_SCHEDULE.intervalMinutes;
  const liveMode = typeof cfg.liveMode === "boolean" ? cfg.liveMode : DEFAULT_SCHEDULE.liveMode;
  const lastSyncAt = cfg.lastSyncAt || latestLogTime || null;
  const nextSyncAt =
    enabled && !paused && lastSyncAt
      ? new Date(new Date(lastSyncAt).getTime() + intervalMinutes * 60_000).toISOString()
      : enabled && !paused
        ? new Date(Date.now() + intervalMinutes * 60_000).toISOString()
        : null;
  return { enabled, paused, intervalMinutes, liveMode, lastSyncAt, nextSyncAt };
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
    const { data: existing } = await supabase
      .from("provider_settings")
      .select("*")
      .eq("provider", SCHEDULE_KEY)
      .maybeSingle();

    const merged = {
      ...DEFAULT_SCHEDULE,
      ...(existing?.config && typeof existing.config === "object" ? existing.config : {}),
      ...parsed.data,
    };
    const enabled = typeof parsed.data.enabled === "boolean" ? parsed.data.enabled : (existing?.enabled ?? true);

    const { error } = await supabase.from("provider_settings").upsert({
      provider: SCHEDULE_KEY,
      enabled,
      config: {
        paused: Boolean(merged.paused),
        intervalMinutes: ALLOWED_INTERVALS.includes(merged.intervalMinutes) ? merged.intervalMinutes : 30,
        liveMode: Boolean(merged.liveMode),
        lastSyncAt: merged.lastSyncAt || null,
      },
      updated_at: new Date().toISOString(),
    }, { onConflict: "provider" });

    if (error) throw error;
    return Response.json({
      success: true,
      schedule: normalizeSchedule({ enabled, config: merged }, merged.lastSyncAt),
    });
  } catch (error) {
    console.error("Job sync schedule save failed:", error);
    return jsonError("Unable to save schedule settings. Apply migration 20261230154000_job_sync_schedule.sql.", 503);
  }
}

export async function PATCH(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const parsed = z.object({ provider: z.string().min(1), enabled: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success || !JOB_PROVIDERS.some((item) => item.id === parsed.data.provider)) return jsonError("Invalid provider setting.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("provider_settings").upsert({
      provider: parsed.data.provider,
      enabled: parsed.data.enabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: "provider" });
    if (error) throw error;
    return Response.json({ success: true });
  } catch (error) {
    console.error("Provider setting update failed:", error);
    return jsonError("Unable to update provider setting.", 503);
  }
}

export async function POST(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const body = await request.json().catch(() => ({}));
  const action = body?.action || "enqueue-and-run";
  try {
    const supabase = createSupabaseAdminClient();
    if (action === "pause" || action === "resume") {
      const paused = action === "pause";
      const { data: existing } = await supabase.from("provider_settings").select("*").eq("provider", SCHEDULE_KEY).maybeSingle();
      const prevCfg = existing?.config && typeof existing.config === "object" ? existing.config : {};
      const { error } = await supabase.from("provider_settings").upsert({
        provider: SCHEDULE_KEY,
        enabled: existing?.enabled ?? true,
        config: { ...DEFAULT_SCHEDULE, ...prevCfg, paused },
        updated_at: new Date().toISOString(),
      }, { onConflict: "provider" });
      if (error) throw error;
      return Response.json({ success: true, paused });
    }
    if (action === "enqueue") return Response.json({ success: true, ...(await enqueueSyncQueue({ providerIds: body?.providers })) });
    if (action === "retry-failed") {
      const { data, error } = await supabase.from("sync_queue").update({ status: "queued", attempts: 0, last_error: null, run_after: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("status", "failed").select("id");
      if (error) throw error;
      return Response.json({ success: true, retried: data?.length || 0 });
    }
    if (action === "next-batch") return Response.json({ success: true, ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000 })) });
    if (action !== "enqueue-and-run" && action !== "fetch-now") return jsonError("Unknown job sync action.", 400);
    return Response.json({ success: true, ...(await syncJobs({ maxItems: 2 })) });
  } catch (error) {
    console.error("Admin job sync failed:", error);
    return jsonError("Job sync could not complete. Check Supabase configuration and queue migrations.", 503);
  }
}
