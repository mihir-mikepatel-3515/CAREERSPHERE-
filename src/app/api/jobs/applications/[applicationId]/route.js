import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const updateSchema = z.object({
  preparationStage: z.enum(["Saved","Preparing Application","Ready to Apply","Application Opened"]).optional(),
  status: z.enum(["started", "applied", "interview", "rejected", "offer", "withdrawn"]).optional(),
  confirmedExternalSubmission: z.boolean().optional().default(false),
  followUp: z.string().date().nullable().optional(),
  notes: z.string().max(12000).optional(),
  interviewAt: z.string().datetime({ offset: true }).nullable().optional(),
  coverLetter: z.string().max(12000).optional(),
  coverLetterId: z.string().max(200).optional(),
  resumeId: z.string().max(200).optional(),
  resumeFile: z.string().max(500).optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "No application changes were provided." });

function mapApplication(row) {
  const snapshot = row.job_snapshot || {};
  return {
    id: row.id,
    jobId: row.job_id || snapshot.external_job_id || null,
    jobTitle: snapshot.title || "Job opportunity",
    company: snapshot.company || "Company not listed",
    location: snapshot.location || "Location not specified",
    sourceName: snapshot.source_name || "Employer website",
    sourceUrl: snapshot.source_url || "",
    employmentType: snapshot.employment_type || "Not specified",
    resumeId: row.resume_id || "",
    resumeFile: row.resume_file_path || "",
    resume: row.resume_id ? { id: row.resume_id, resumeId: row.resume_id, title: "Saved resume" }
      : row.resume_file_path ? { fileName: row.resume_file_path.split("/").at(-1), resumeFile: row.resume_file_path } : null,
    coverLetter: row.cover_letter || "",
    coverLetterId: row.cover_letter_id || "",
    portfolioUrl: getSafeHttpUrl(row.portfolio_url || ""),
    followUp: row.follow_up_at || "",
    packages: (row.application_packages || []).map(item => ({
      revision:item.revision, preparedAt:item.prepared_at,
      resumeId:item.resume_id, uploaded:Boolean(item.resume_file_path),
      letterId:item.cover_letter_id, letter:item.cover_letter,
      portfolio:getSafeHttpUrl(item.portfolio_url), source:getSafeHttpUrl(item.source_url),
    })).sort((a,b) => b.revision - a.revision),
    timeline: row.application_events?.map(event => ({status:event.status,date:event.created_at,note:"Status changed"}))
      .sort((a,b) => a.date.localeCompare(b.date)),
    notes: row.notes || "",
    interviewDate: row.interview_at || "",
    status: row.status,
    preparationStage: row.preparation_stage,
    startedAt: row.started_at,
    appliedAt: row.applied_at,
    updatedAt: row.updated_at,
    jobSnapshot: snapshot,
  };
}

export async function GET(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsedId = idSchema.safeParse((await params).applicationId);
  if (!parsedId.success) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("applications").select("*,application_events(status,created_at),application_packages(revision,prepared_at,resume_id,resume_file_path,cover_letter_id,cover_letter,portfolio_url,source_url)").eq("id", parsedId.data).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
    return Response.json({ success: true, application: mapApplication(data) });
  } catch (error) {
    console.error("Application detail load failed:", error);
    return Response.json({ success: false, message: "Unable to load this application." }, { status: 503 });
  }
}

export async function PATCH(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsedId = idSchema.safeParse((await params).applicationId);
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsedId.success || !parsed.success) return Response.json({ success: false, message: "Invalid application update." }, { status: 400 });
  const update = { updated_at: new Date().toISOString() };
  if (parsed.data.followUp !== undefined) update.follow_up_at = parsed.data.followUp;
  if (parsed.data.notes !== undefined) update.notes = parsed.data.notes;
  if (parsed.data.interviewAt !== undefined) update.interview_at = parsed.data.interviewAt;
  if (parsed.data.coverLetter !== undefined) update.cover_letter = parsed.data.coverLetter;
  if (parsed.data.coverLetterId !== undefined) update.cover_letter_id = parsed.data.coverLetterId;
  if (parsed.data.resumeId !== undefined) update.resume_id = parsed.data.resumeId || null;
  if (parsed.data.resumeFile !== undefined) {
    if (parsed.data.resumeFile && !parsed.data.resumeFile.startsWith(`${user.id}/`)) return Response.json({ success: false, message: "Choose a resume uploaded to your account." }, { status: 400 });
    update.resume_file_path = parsed.data.resumeFile || null;
  }
  try {
    const supabase = await createClient();
    const { data: existing, error: existingError } = await supabase
      .from("applications")
      .select("status,applied_at")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
    if(parsed.data.preparationStage){
      if(existing.status!=="started"||parsed.data.status)return Response.json({message:"Only pending applications can be prepared."},{status:400});
      update.preparation_stage=parsed.data.preparationStage;
    }
    const confirmingStartedApplication =
      existing.status === "started" &&
      parsed.data.status !== undefined &&
      parsed.data.status !== "started";
    if (confirmingStartedApplication && !parsed.data.confirmedExternalSubmission) {
      return Response.json({
        success: false,
        code: "EXTERNAL_SUBMISSION_CONFIRMATION_REQUIRED",
        message: "Confirm that you submitted the application on the employer website.",
      }, { status: 400 });
    }
    if (parsed.data.status) {
      update.status = parsed.data.status;
      if (parsed.data.status !== "started" && existing.status === "started") {
        update.applied_at = new Date().toISOString();
      } else if (parsed.data.status === "applied" && existing.status !== "applied") {
        update.applied_at = new Date().toISOString();
      }
      if (parsed.data.status === "started") update.applied_at = null;
    }
    const { data, error } = await supabase.from("applications").update(update).eq("id", parsedId.data).eq("user_id", user.id).select("*,application_events(status,created_at),application_packages(revision,prepared_at,resume_id,resume_file_path,cover_letter_id,cover_letter,portfolio_url,source_url)").maybeSingle();
    if (error) throw error;
    if (!data) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
    return Response.json({ success: true, application: mapApplication(data) });
  } catch (error) {
    console.error("Application update failed:", error);
    return Response.json({ success: false, message: "Unable to update this application." }, { status: 503 });
  }
}

export async function DELETE(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsedId = idSchema.safeParse((await params).applicationId);
  if (!parsedId.success) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("applications").delete().eq("id", parsedId.data).eq("user_id", user.id).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return Response.json({ success: false, message: "Application not found." }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    console.error("Application delete failed:", error);
    return Response.json({ success: false, message: "Unable to remove this application." }, { status: 503 });
  }
}
