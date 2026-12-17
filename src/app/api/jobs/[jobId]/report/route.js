import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const paramsSchema = z.object({ jobId: z.string().uuid() });
const bodySchema = z.object({ reason: z.string().trim().min(1).max(1000) });

export async function POST(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to report a job." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "job-report", { limit: 10, windowSeconds: 3600, userId: user.id });
  if (rateLimited) return rateLimited;
  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) return Response.json({ success: false, message: "Invalid job listing." }, { status: 400 });
  const parsedBody = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsedBody.success) return Response.json({ success: false, message: "Add a short reason for this report." }, { status: 400 });
  try {
    const supabase = await createClient();
    const { data: job, error: jobError } = await supabase.from("jobs").select("id").eq("id", parsedParams.data.jobId).eq("status", "active").maybeSingle();
    if (jobError) throw jobError;
    if (!job) return Response.json({ success: false, message: "This job listing is no longer active." }, { status: 404 });
    const { error } = await supabase.from("job_reports").insert({
      user_id: user.id,
      job_id: job.id,
      reason: parsedBody.data.reason,
    });
    if (error) throw error;
    return Response.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Job report submission failed:", error);
    return Response.json({ success: false, message: "Unable to submit this report." }, { status: 503 });
  }
}
