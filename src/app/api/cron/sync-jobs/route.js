import { enqueueSyncQueue, processSyncQueue } from "@/lib/jobs/sync";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recheckDueEmployers } from "@/lib/jobs/employer-intelligence";

export const maxDuration = 60;

function json(payload, status = 200) {
  return Response.json(payload, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function dispatch(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return json({ success: false, message: "CRON_SECRET is not configured." }, 503);
  const supplied = request.headers.get("x-cron-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (supplied !== secret) return json({ success: false, message: "Unauthorized." }, 401);

  const body = request.method === "POST" ? await request.json().catch(() => null) : null;
  // GET is the automatic scheduler entry, including older Vercel enqueue URLs.
  const action = request.method === "GET" ? "tick" : body?.action;
  const providerIds = body?.providers;
  if (providerIds != null && (!Array.isArray(providerIds) || providerIds.some(id => typeof id !== "string"))) {
    return json({ success: false, message: "Invalid provider list." }, 400);
  }
  try {
    if (action === "enqueue") {
      return json({ success: true, ...await enqueueSyncQueue({ providerIds }) });
    }
    if (action === "process") {
      return json({ success: true, ...await processSyncQueue({ providerIds }) });
    }
    if (action && action !== "tick") return json({ success: false, message: "Unknown sync action." }, 400);

    const employerChecks = recheckDueEmployers(createSupabaseAdminClient()).then(results=>({
      checked:results.filter(result=>result.status==="fulfilled").length,
      failed:results.filter(result=>result.status==="rejected").length,
    })).catch(()=>({unavailable:true}));
    const queued = await enqueueSyncQueue({ automatic: true });
    const batch = queued.state === "paused" ? {} : await processSyncQueue({ automatic: true });
    return json({ success: true, queued, ...batch, employerChecks:await employerChecks });
  } catch (error) {
    console.error("Job synchronization failed.", error?.code || error?.name);
    return json({ success: false, message: "Job sync queue is temporarily unavailable." }, 500);
  }
}

export const GET = dispatch;
export const POST = dispatch;
