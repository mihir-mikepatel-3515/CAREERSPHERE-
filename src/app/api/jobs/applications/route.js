import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";
import { buildApplicationInsert } from "@/lib/jobs/application-core.mjs";
import { getApplicationProfileEligibility } from "@/lib/jobs/application-eligibility.mjs";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { getProfileCompletionDetails } from "@/lib/profileManager";

const snapshotSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  location: z.string().trim().max(300).default("Location not specified"),
  sourceName: z.string().trim().max(120).default("Employer website"),
  sourceUrl: z.union([
    z.string().url().max(2000).refine((value) => Boolean(getSafeHttpUrl(value)), "Use a valid HTTP or HTTPS source URL."),
    z.literal(""),
  ]).default(""),
  employmentType: z.string().trim().max(60).optional(),
});

const applicationSchema = z.object({
  jobId: z.string().trim().min(1).max(300),
  jobSnapshot: snapshotSchema.optional(),
  resumeId: z.string().max(200).optional(),
  resumeFile: z.string().max(500).optional(),
  coverLetter: z.string().max(12000).optional(),
  coverLetterId: z.string().max(200).optional(),
  status: z.enum(["started", "applied", "interview", "rejected", "offer", "withdrawn"]).optional(),
  notes: z.string().max(12000).optional(),
  interviewAt: z.string().datetime({ offset: true }).nullable().optional(),
  appliedAt: z.string().datetime({ offset: true }).optional(),
  portfolioUrl: z.string().max(1000).refine(value => !value || Boolean(getSafeHttpUrl(value)), "Invalid portfolio URL.").optional(),
  followUp: z.string().date().optional(),
  preparationStage: z.enum(["Saved","Preparing Application","Ready to Apply","Application Opened"]).optional(),
  manual: z.boolean().optional().default(false),
}).refine(value => !value.manual || /^MANUAL-[0-9]+$/.test(value.jobId), {message:"Use the application workflow for listed jobs."})
.refine((value) => value.manual || (value.preparationStage && z.string().uuid().safeParse(value.jobId).success) || Boolean(value.resumeId || value.resumeFile), {
  message: "Choose a saved resume or upload a file.",
}).refine((value) => value.manual || (!value.status && !value.appliedAt), {
  message: "Application status is confirmed in the Job Tracker after starting.",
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
    portfolioUrl: getSafeHttpUrl(row.portfolio_url || ""),
    followUp: row.follow_up_at || "",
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

function safeProfileData(value) {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

async function getApplicationEligibility(supabase, user) {
  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", user.id)
    .eq("data_key", `careersphere-profile-${user.id}`)
    .maybeSingle();
  if (error) throw error;

  const profile = safeProfileData(data?.data);
  const personalInfo = profile.personalInfo && typeof profile.personalInfo === "object"
    ? profile.personalInfo
    : {};
  const profileWithAccountDetails = {
    ...profile,
    personalInfo: {
      ...personalInfo,
      fullName: personalInfo.fullName || user.name || "",
      email: personalInfo.email || user.email || "",
      mobile: personalInfo.mobile || user.mobile || "",
    },
  };
  const completion = getProfileCompletionDetails(profileWithAccountDetails).percentage;
  return getApplicationProfileEligibility(profileWithAccountDetails, completion, user);
}

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  try {
    const supabase = await createClient();
    if (new URL(request.url).searchParams.get("eligibility") === "1") {
      return Response.json(await getApplicationEligibility(supabase,user),{headers:{"Cache-Control":"private, no-store"}});
    }
    const { data, error } = await supabase.from("applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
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
  if (user.role !== "member") return Response.json({ success: false, message: "Candidate accounts only." }, { status: 403 });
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
        .eq("id", jobUuid.data).eq("status","active").or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).maybeSingle();
      if (error) throw error;
      job = data;
      if (!job) return Response.json({ success: false, code: "JOB_UNAVAILABLE", message: "This job is no longer available." }, { status: 410 });
    }

    if (!job && !parsed.data.jobSnapshot) return Response.json({ success: false, message: "Job details are required to save this application." }, { status: 400 });
    // Preparation only creates a private tracker entry. It cannot submit an application.
    if (!parsed.data.manual && !(job && parsed.data.preparationStage)) {
      const eligibility = await getApplicationEligibility(supabase, user);
      if (!eligibility.eligible) {
        return Response.json({
          success: false,
          code: "PROFILE_INCOMPLETE",
          message: "Complete your required Master Profile details before applying for jobs.",
          eligibility,
        }, { status: 403 });
      }
    }

    if (!jobUuid.success) {
      const { data: existing, error } = await supabase
        .from("applications")
        .select("id")
        .eq("user_id", user.id)
        .eq("job_snapshot->>external_job_id", parsed.data.jobId)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (existing) return Response.json({ success: false, message: "You have already tracked this job." }, { status: 409 });
    }

    const insertPayload = buildApplicationInsert(user.id, parsed.data, job);
    if (job && parsed.data.preparationStage) {
      insertPayload.preparation_stage=parsed.data.preparationStage;
      const {data:existing,error:lookupError}=await supabase.from("applications").select("id,status")
        .eq("job_id",job.id).eq("user_id",user.id).maybeSingle();
      if(lookupError)throw lookupError;
      if(existing){
        if(existing.status!=="started")return Response.json({message:"This application is already in your tracker."},{status:409});
        const changes={preparation_stage:parsed.data.preparationStage,updated_at:new Date().toISOString()};
        if(parsed.data.resumeFile||parsed.data.resumeId){
          changes.resume_file_path=insertPayload.resume_file_path;
          changes.resume_id=insertPayload.resume_id;
          changes.cover_letter_id=parsed.data.coverLetterId||null;
          changes.portfolio_url=parsed.data.portfolioUrl||null;
        }
        if(parsed.data.coverLetterId)changes.cover_letter_id=parsed.data.coverLetterId;
        if(parsed.data.portfolioUrl)changes.portfolio_url=parsed.data.portfolioUrl;
        const result=await supabase.from("applications").update(changes).eq("id",existing.id)
          .eq("status","started").eq("user_id",user.id).select("*").single();
        if(result.error)throw result.error;
        return Response.json({success:true,application:mapApplication(result.data)});
      }
    }
    insertPayload.portfolio_url = parsed.data.portfolioUrl || null;
    insertPayload.follow_up_at = parsed.data.followUp || null;
    const { data: application, error } = await supabase.from("applications").insert(insertPayload).select("*").single();
    if (error?.code === "23505") return Response.json({ success: false, message: "You have already tracked this job." }, { status: 409 });
    if (error) throw error;
    return Response.json({ success: true, application: mapApplication(application), sourceUrl: insertPayload.job_snapshot.source_url, sourceName: insertPayload.job_snapshot.source_name }, { status: 201 });
  } catch (error) {
    console.error("Application save failed:", error);
    return Response.json({ success: false, message: "Unable to save your application." }, { status: 503 });
  }
}
