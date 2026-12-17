import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { JOB_PROVIDERS, enqueueSyncQueue, processSyncQueue, syncJobs } from "@/lib/jobs/sync";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function requireAdmin(request) {
  const user = await getRequestSessionUser(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  try {
    const supabase = createSupabaseAdminClient();
    const [jobCount, logsResult, settingsResult, queueResult] = await Promise.all([
      supabase.from("jobs").select("id", { count: "estimated", head: true }),
      supabase.from("sync_logs").select("id,provider,fetched,inserted,updated,failed,duration_ms,status,error_messages,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("provider_settings").select("provider,enabled,updated_at"),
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
    return Response.json({
      success: true,
      total: jobCount.count || 0,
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
    if (action === "enqueue") return Response.json({ success: true, ...(await enqueueSyncQueue({ providerIds: body?.providers })) });
    const supabase = createSupabaseAdminClient();
    if (action === "retry-failed") {
      const { data, error } = await supabase.from("sync_queue").update({ status: "queued", attempts: 0, last_error: null, run_after: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("status", "failed").select("id");
      if (error) throw error;
      return Response.json({ success: true, retried: data?.length || 0 });
    }
    if (action === "next-batch") return Response.json({ success: true, ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000 })) });
    if (action !== "enqueue-and-run") return jsonError("Unknown job sync action.", 400);
    return Response.json({ success: true, ...(await syncJobs({ maxItems: 2 })) });
  } catch (error) {
    console.error("Admin job sync failed:", error);
    return jsonError("Job sync could not complete. Check Supabase configuration and queue migrations.", 503);
  }
}
