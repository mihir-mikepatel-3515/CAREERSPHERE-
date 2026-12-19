import { enqueueSyncQueue, processSyncQueue } from "@/lib/jobs/sync";

export const maxDuration = 60;

function isAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const supplied = request.headers.get("x-cron-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return supplied === secret;
}

export async function GET(request) {
  if (!process.env.CRON_SECRET) return Response.json({ success: false, message: "CRON_SECRET is not configured." }, { status: 503 });
  if (!isAuthorized(request)) return Response.json({ success: false, message: "Unauthorized." }, { status: 401 });
  const action = new URL(request.url).searchParams.get("action");
  try {
    if (action === "enqueue") {
      return Response.json({ success: true, ...(await enqueueSyncQueue()), ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000 })), completedAt: new Date().toISOString() });
    }
    return Response.json({ success: true, ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000 })) });
  } catch (error) {
    console.error("Job sync queue failed:", error);
    return Response.json({ success: false, message: "Job sync queue is temporarily unavailable." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!process.env.CRON_SECRET) return Response.json({ success: false, message: "CRON_SECRET is not configured." }, { status: 503 });
  if (!isAuthorized(request)) return Response.json({ success: false, message: "Unauthorized." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  try {
    if (body?.action === "enqueue") {
      return Response.json({ success: true, ...(await enqueueSyncQueue({ providerIds: body.providers })), completedAt: new Date().toISOString() });
    }
    return Response.json({ success: true, ...(await processSyncQueue({ maxItems: 2, budgetMs: 50000 })) });
  } catch (error) {
    console.error("Job sync queue failed:", error);
    return Response.json({ success: false, message: "Job sync queue is temporarily unavailable." }, { status: 500 });
  }
}
