import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { createClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { selectedCareerProfile } from "@/lib/jobs/intelligence-server";
import { employerAnalysis, employerDetails, employerRow } from "@/lib/jobs/employer-intelligence";

const headers = {"Cache-Control":"private, no-store"};
const uuid = z.string().uuid();
const reportSchema = z.object({action:z.literal("report"),id:uuid,category:z.enum(["impersonation","payment","conflicting","other"]),
  reason:z.string().trim().min(1).max(1000)}).strict();
const analysisSchema = z.object({action:z.literal("analysis"),id:uuid}).strict();

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user?.id) return jsonError("Candidate sign-in required.",401);
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const jobId = params.get("jobId");
  if ((Boolean(id)===Boolean(jobId)) || !uuid.safeParse(id || jobId).success) return jsonError("Select an employer or vacancy.",400);
  const limited = await enforceRateLimit(request,"employer-details",{userId:user.id,limit:60,windowSeconds:60});
  if (limited) return limited;
  try {
    const details = await employerDetails(createSupabaseAdminClient(),id,jobId);
    return details ? Response.json(details,{headers}) : jsonError("Employer information is unavailable.",404);
  } catch {
    return jsonError("Employer information is temporarily unavailable.",503);
  }
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user?.id) return jsonError("Candidate sign-in required.",401);
  const parsed = z.discriminatedUnion("action",[reportSchema,analysisSchema]).safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return jsonError("Select a valid employer and action.",400);
  const {id,action} = parsed.data;
  const limited = await enforceRateLimit(request,`job-employer-${action}`,{userId:user.id,limit:action==="report" ? 10 : 5,
    windowSeconds:action==="report" ? 3600 : 60});
  if (limited) return limited;
  try {
    const db = createSupabaseAdminClient();
    const employer = await employerRow(db,id);
    if (!employer) return jsonError("Employer record not found.",404);
    if (action==="report") {
      const {error} = await db.from("job_employer_reports").insert({employer_id:id,reporter:user.id,
        category:parsed.data.category,reason:parsed.data.reason});
      if (error?.code==="23505") return jsonError("You already have an open report for this employer.",409);
      if (error) throw error;
      return Response.json({success:true},{headers,status:201});
    }
    if (employer.status!=="verified") return jsonError("Employer verification is required for personalized insights.",409);
    const profile = await selectedCareerProfile(await createClient());
    if (!profile) return jsonError("Select an approved career profile first.",409);
    return Response.json(await employerAnalysis(db,employer,profile,user.id,request.signal),{headers});
  } catch {
    return jsonError("The employer request could not be completed.",503);
  }
}
