import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";
import { buildApplicationInsert } from "@/lib/jobs/application-core.mjs";

const snapshotSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  location: z.string().trim().max(300).default("Location not specified"),
  sourceName: z.string().trim().max(120).default("Employer website"),
  sourceUrl: z.union([z.string().url().max(2000), z.literal("")]).default(""),
  employmentType: z.string().trim().max(60).optional(),
});

const applicationSchema = z.object({
  jobId: z.string().trim().min(1).max(300),
  jobSnapshot: snapshotSchema.optional(),
  resumeId: z.string().max(200).optional(),
  resumeFile: z.string().max(500).optional(),
  coverLetter: z.string().max(12000).optional(),
  coverLetterId: z.string().max(200).optional(),
  status: z.enum(["applied", "interview", "rejected", "offer", "withdrawn"]).optional(),
  notes: z.string().max(12000).optional(),
  interviewAt: z.string().datetime({ offset: true }).nullable().optional(),
  appliedAt: z.string().datetime({ offset: true }).optional(),
  manual: z.boolean().optional().default(false),
}).refine((value) => value.manual || Boolean(value.resumeId || value.resumeFile), {
  message: "Choose a saved resume or upload a file.",
});

function mapApplication(row) {
  const snapshot = row.job_snapshot || {};
  return {
    id: row.id,
    jobId: row.job_id || row.job_snapshot?.external_job_id || null,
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
    notes: row.notes || "",
    interviewDate: row.interview_at || "",
    status: row.status,
    appliedAt: row.applied_at,
    updatedAt: row.updated_at,
    jobSnapshot: snapshot,
  };
}

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("applications").select("*").eq("user_id", user.id).order("applied_at", { ascending: false });
    if (error) throw error;
    return Response.json({ success: true, applications: (data || []).map(mapApplication) });
  } catch (error) {
    console.error("Application list failed:", error);
    return Response.json({ success: false, message: "Unable to load applications." }, { status: 503 });
  }
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to save an application." }, { status: 401 });
  const parsed = applicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, message: parsed.error.issues[0]?.message || "Invalid application." }, { status: 400 });
  if (parsed.data.resumeFile && !parsed.data.resumeFile.startsWith(`${user.id}/`)) {
    return Response.json({ success: false, message: "Choose a resume uploaded to your account." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const jobUuid = z.string().uuid().safeParse(parsed.data.jobId);
    let job = null;
    if (jobUuid.success) {
      const { data, error } = await supabase.from("jobs").select("id,title,company,location_text,city,state,country,source_name,source_url,job_type")
        .eq("id", jobUuid.data).maybeSingle();
      if (error) throw error;
      job = data;
    }

    if (!job && !parsed.data.jobSnapshot) return Response.json({ success: false, message: "Job details are required to save this application." }, { status: 400 });
    const insertPayload = buildApplicationInsert(user.id, parsed.data, job);
    const { data: application, error } = await supabase.from("applications").insert(insertPayload).select("*").single();
    if (error?.code === "23505") return Response.json({ success: false, message: "You have already applied for this job." }, { status: 409 });
    if (error) throw error;
    return Response.json({ success: true, application: mapApplication(application), sourceUrl: insertPayload.job_snapshot.source_url, sourceName: insertPayload.job_snapshot.source_name }, { status: 201 });
  } catch (error) {
    console.error("Application save failed:", error);
    return Response.json({ success: false, message: "Unable to save your application." }, { status: 503 });
  }
}
