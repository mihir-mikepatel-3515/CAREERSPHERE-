import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { readV4WorkerState } from "@/lib/jobs/discovery-engine/v4-reader.mjs";
import { SCORING_VERSION } from "@/lib/jobs/intelligence.mjs";
import { isJobEngineV4Enabled } from "@/lib/jobs/discovery-engine/pipeline.mjs";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user?.id) return jsonError("Candidate sign-in required.", 401);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let timer = null;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (timer) clearInterval(timer);
        try { controller.close(); } catch { /* already closed */ }
      };
      const send = () => {
        if (closed || request.signal.aborted) { cleanup(); return; }
        try {
          const state = readV4WorkerState();
          const payload = {
            engine: isJobEngineV4Enabled() ? "v4-temporary-index" : "v3-supabase",
            scoringVersion: SCORING_VERSION,
            liveDiscoveryActive: Boolean(state?.workerHeartbeat),
            lastHeartbeat: state?.workerHeartbeat || null,
            lastCompletedAt: state?.completedAt || null,
            operationalProviders: state?.operationalProviders ?? 0,
            totalDiscovered: state?.totalDiscovered ?? 0,
            tempStoreCount: state?.temporaryStorage?.count ?? 0,
          };
          controller.enqueue(encoder.encode(`event: job-index-update\ndata: ${JSON.stringify(payload)}\n\n`));
        } catch {
          cleanup();
        }
      };
      send();
      timer = setInterval(send, 15_000);
      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      // Client disconnected cleanly; abort handler clears interval.
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
