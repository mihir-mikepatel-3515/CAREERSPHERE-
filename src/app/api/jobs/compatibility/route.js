import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { createClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getMatchingSettings, selectedCareerProfile } from "@/lib/jobs/intelligence-server";
import { compatibilitySnapshot, compatibilitySuggestions, loadCompatibilityVacancy } from "@/lib/jobs/compatibility-server";

const bodySchema = z.object({jobId:z.string().uuid(),assist:z.boolean().optional()}).strict();
const headers = {"Cache-Control":"private, no-store"};

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user?.id) return jsonError("Candidate sign-in required.",401);
  if (user.role!=="member") return jsonError("Candidate access required.",403);
  const parsed = bodySchema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return jsonError("Select a valid vacancy.",400);
  const {jobId,assist} = parsed.data;
  const limited = await enforceRateLimit(request,assist ? "job-compatibility-ai" : "job-compatibility",
    {userId:user.id,limit:assist ? 5 : 45,windowSeconds:60});
  if (limited) return limited;
  try {
    const db = await createClient();
    const admin = createSupabaseAdminClient();
    const [profile,job,{settings}] = await Promise.all([
      selectedCareerProfile(db),loadCompatibilityVacancy(admin,jobId),getMatchingSettings(),
    ]);
    const snapshot = await compatibilitySnapshot(admin,profile,job,settings,{requireVisible:true});
    if (!snapshot) return jsonError("This vacancy is unavailable for the active career profile.",404);
    if (assist) return Response.json(await compatibilitySuggestions(snapshot,profile,user.id,request.signal),{headers});
    const {description: _description, ...report} = snapshot;
    return Response.json({report},{headers});
  } catch {
    return jsonError("Compatibility details are temporarily unavailable.",503);
  }
}
