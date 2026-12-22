import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

const legacyAppSchema = z.object({
  jobId: z.string().min(1).max(300),
  jobTitle: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  location: z.string().max(300).optional().default("Location not specified"),
  employmentType: z.string().max(60).optional().default("Not specified"),
  sourceName: z.string().max(120).optional().default("CareerSphere"),
  sourceUrl: z.string().max(2000).optional().default(""),
  status: z.string().max(40).optional().default("applied"),
  appliedAt: z.string().nullish(),
  resumeId: z.string().max(200).optional(),
  resume: z.object({ resumeId: z.string().max(200).optional(), resumeFile: z.string().max(500).optional() }).passthrough().optional(),
  coverLetter: z.string().max(12000).optional().default(""),
  coverLetterId: z.string().max(200).optional().default(""),
  notes: z.string().max(12000).optional().default(""),
  interviewDate: z.string().optional().default(""),
}).passthrough();

function databaseStatus(value) {
  const status = String(value || "applied").toLowerCase();
  if (["interview", "rejected", "offer", "withdrawn"].includes(status)) return status;
  if (status === "accepted") return "offer";
  return "applied";
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsed = z.object({ applications: z.array(legacyAppSchema).max(500) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, message: "Invalid local application records." }, { status: 400 });
  try {
    const supabase = await createClient();
    const candidateIds = parsed.data.applications.map((item) => item.jobId).filter((id) => z.string().uuid().safeParse(id).success);
    let validJobs = new Map();
    if (candidateIds.length) {
      const { data, error } = await supabase.from("jobs").select("id,title,company,location_text,city,state,country,source_name,source_url,job_type").in("id", candidateIds);
      if (error) throw error;
      validJobs = new Map((data || []).map((job) => [job.id, job]));
    }
    const { data: existingRows, error: existingError } = await supabase.from("applications").select("job_id,job_snapshot").eq("user_id", user.id);
    if (existingError) throw existingError;
    const existingIds = new Set((existingRows || []).map((row) => row.job_id).filter(Boolean));
    const existingExternalIds = new Set((existingRows || []).map((row) => row.job_snapshot?.external_job_id).filter(Boolean));
    const rows = [];
    for (const raw of parsed.data.applications) {
      if (/^(started|saved|documents prepared|application website opened|draft)$/i.test(raw.status.trim())) continue;
      const job = validJobs.get(raw.jobId);
      if (job && existingIds.has(job.id)) continue;
      if (!job && existingExternalIds.has(raw.jobId)) continue;
      const sourceUrl = raw.sourceUrl.startsWith("https://") || raw.sourceUrl.startsWith("http://") ? raw.sourceUrl : "";
      const snapshot = job ? {
        title: job.title,
        company: job.company,
        location: job.location_text || [job.city, job.state, job.country].filter(Boolean).join(", "),
        source_name: job.source_name,
        source_url: job.source_url || "",
        employment_type: job.job_type,
      } : {
        title: raw.jobTitle,
        company: raw.company,
        location: raw.location || "Location not specified",
        source_name: raw.sourceName || "CareerSphere",
        source_url: sourceUrl,
        employment_type: raw.employmentType || "Not specified",
        external_job_id: raw.jobId,
      };
      const legacyResumePath = raw.resume?.resumeFile;
      rows.push({
        user_id: user.id,
        job_id: job?.id || null,
        job_snapshot: snapshot,
        resume_id: raw.resume?.resumeId || raw.resumeId || null,
        resume_file_path: typeof legacyResumePath === "string" && legacyResumePath.startsWith(`${user.id}/`) ? legacyResumePath : null,
        cover_letter: raw.coverLetter || null,
        cover_letter_id: raw.coverLetterId || null,
        status: databaseStatus(raw.status),
        notes: raw.notes || "",
        interview_at: raw.interviewDate && !Number.isNaN(Date.parse(raw.interviewDate)) ? new Date(raw.interviewDate).toISOString() : null,
        applied_at: raw.appliedAt && !Number.isNaN(Date.parse(raw.appliedAt)) ? new Date(raw.appliedAt).toISOString() : new Date().toISOString(),
      });
      if (job) existingIds.add(job.id);
      else existingExternalIds.add(raw.jobId);
    }
    if (rows.length) {
      const { error } = await supabase.from("applications").insert(rows);
      if (error) throw error;
    }
    return Response.json({ success: true, imported: rows.length });
  } catch (error) {
    console.error("Local application transfer failed:", error);
    return Response.json({ success: false, message: "Unable to move local applications to Supabase. The local records remain in this browser." }, { status: 503 });
  }
}
