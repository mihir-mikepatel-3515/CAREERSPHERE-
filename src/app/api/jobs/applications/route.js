import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { connectMongo } from "@/lib/server/mongo";
import Application from "@/models/Application";
import Job from "@/models/Job";

const schema = z.object({ jobId: z.string().regex(/^[a-f\d]{24}$/i), resumeId: z.string().max(200).optional(), resumeFile: z.string().max(500).optional(), coverLetter: z.string().max(12000).optional() }).refine((v) => Boolean(v.resumeId || v.resumeFile), { message: "Choose a saved resume or upload a file." });
export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  try { await connectMongo(); const rows = await Application.find({ userId: user.id }).select("jobId status appliedAt").lean(); return Response.json({ success: true, applications: rows.map((row) => ({ jobId: String(row.jobId), status: row.status, appliedAt: row.appliedAt })) }); }
  catch (error) { console.error("Application list failed:", error); return Response.json({ success: false, message: "Unable to load applications." }, { status: 503 }); }
}
export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to apply." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, message: parsed.error.issues[0]?.message || "Invalid application." }, { status: 400 });
  try {
    await connectMongo();
    const job = await Job.findById(parsed.data.jobId).select("sourceUrl sourceName").lean();
    if (!job) return Response.json({ success: false, message: "Job listing was not found." }, { status: 404 });
    const application = await Application.create({ ...parsed.data, userId: user.id, status: "applied", appliedAt: new Date() });
    return Response.json({ success: true, application: { id: application.id, appliedAt: application.appliedAt }, sourceUrl: job.sourceUrl, sourceName: job.sourceName });
  } catch (error) {
    if (error?.code === 11000) return Response.json({ success: false, message: "You have already applied for this job." }, { status: 409 });
    console.error("Application save failed:", error); return Response.json({ success: false, message: "Unable to save your application." }, { status: 503 });
  }
}
