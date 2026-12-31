import { createClient } from "@/lib/supabase/server";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { selectedCareerProfile } from "@/lib/jobs/intelligence-server";
import { preferencesSchema } from "@/lib/jobs/intelligence.mjs";

async function handle(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return jsonError("Sign in to manage job preferences.",401);
  try {
    const db = await createClient();
    const profile = await selectedCareerProfile(db,user.id);
    if (!profile) return jsonError("Select an available career profile.",409);
    if (request.method === "GET") {
      return Response.json({ profileId:profile.id, profileName:profile.name, preferences:profile.preferences },
        { headers:{"Cache-Control":"private, no-store"} });
    }
    const body = await request.json().catch(() => null);
    const parsed = preferencesSchema.safeParse(body?.preferences);
    if (!parsed.success) return jsonError("Invalid job preferences.",400);
    if (body.profileId !== profile.id) return jsonError("Your active profile changed. Reopen preferences.",409);
    const { error } = await db.from("job_preferences").upsert({
      user_id:user.id, profile_id:profile.id, preferences:parsed.data, updated_at:new Date().toISOString(),
    },{onConflict:"profile_id"});
    if (error) throw error;
    return Response.json({ success:true, profileId:profile.id });
  } catch {
    return jsonError("Job preferences are temporarily unavailable.",503);
  }
}
export const GET = handle;
export const PUT = handle;
