import { z } from "zod";
import { syncJobs } from "@/lib/jobs/sync";

export async function GET(request) {
  return run(request);
}
export async function POST(request) {
  return run(request);
}

async function run(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ success: false, message: "CRON_SECRET is not configured." }, { status: 503 });
  const supplied = request.headers.get("x-cron-secret") || request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (supplied !== secret) return Response.json({ success: false, message: "Unauthorized." }, { status: 401 });
  const bodySchema = z.object({ providers: z.array(z.string().min(1)).max(20).optional() }).default({});
  let body = {};
  if (request.method === "POST") {
    try { body = bodySchema.parse(await request.json()); }
    catch { return Response.json({ success: false, message: "Invalid sync request." }, { status: 400 }); }
  }
  try {
    const results = await syncJobs({ providerIds: body.providers });
    return Response.json({ success: true, results, completedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Job sync failed:", error);
    return Response.json({ success: false, message: "Job sync failed. Check database connectivity and server logs." }, { status: 500 });
  }
}
