import { z } from "zod";
import { connectMongo } from "@/lib/server/mongo";
import { getRequestSessionUser } from "@/lib/server/authStore";
import Job from "@/models/Job";
import JobSyncLog from "@/models/JobSyncLog";
import JobProviderSetting from "@/models/JobProviderSetting";
import { JOB_PROVIDERS, syncJobs } from "@/lib/jobs/sync";

async function admin(request) { const user = await getRequestSessionUser(request); return user?.role === "admin" ? user : null; }
export async function GET(request) {
  if (!await admin(request)) return Response.json({ success: false, message: "Administrator sign-in required." }, { status: 401 });
  try {
    await connectMongo();
    const [logs, total, settings] = await Promise.all([JobSyncLog.find({}).sort({ createdAt: -1 }).limit(100).lean(), Job.countDocuments({}), JobProviderSetting.find({}).lean()]);
    const configured = new Map(settings.map((item) => [item.provider, item.enabled]));
    return Response.json({ success: true, total, logs, providers: JOB_PROVIDERS.map(({ id, name }) => ({ id, name, enabled: configured.get(id) !== false })) });
  } catch (error) { console.error("Job sync dashboard failed:", error); return Response.json({ success: false, message: "Job sync dashboard unavailable." }, { status: 503 }); }
}
export async function PATCH(request) {
  if (!await admin(request)) return Response.json({ success: false, message: "Administrator sign-in required." }, { status: 401 });
  const schema = z.object({ provider: z.string().min(1), enabled: z.boolean() });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !JOB_PROVIDERS.some((item) => item.id === parsed.data.provider)) return Response.json({ success: false, message: "Invalid provider setting." }, { status: 400 });
  try { await connectMongo(); await JobProviderSetting.findOneAndUpdate({ provider: parsed.data.provider }, { $set: { enabled: parsed.data.enabled } }, { upsert: true, new: true }); return Response.json({ success: true }); }
  catch (error) { console.error("Provider setting update failed:", error); return Response.json({ success: false, message: "Unable to update provider setting." }, { status: 503 }); }
}
export async function POST(request) {
  if (!await admin(request)) return Response.json({ success: false, message: "Administrator sign-in required." }, { status: 401 });
  try { return Response.json({ success: true, results: await syncJobs() }); }
  catch (error) { console.error("Admin job sync failed:", error); return Response.json({ success: false, message: "Job sync failed." }, { status: 503 }); }
}
