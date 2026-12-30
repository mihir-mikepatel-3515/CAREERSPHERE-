import { z } from "zod";
import { NextResponse } from "next/server";
import { getAdminSessionUser, getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import { readSupabaseProfileRow } from "@/lib/server/authStore";
import { profileProgress } from "@/lib/profileProgress.mjs";

export async function GET(request) {
  const sessionUser = await getAdminSessionUser(request);
  if (sessionUser?.role !== "admin") return jsonError("Administrator sign-in required.", sessionUser ? 403 : 401);

  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return jsonError("Supabase server-side secret key is not configured.", 503);

  const requestedId = new URL(request.url).searchParams.get("id");
  if (requestedId) {
    if (!z.string().uuid().safeParse(requestedId).success) return jsonError("Invalid member ID.",400);
    const { data, error } = await adminClient.auth.admin.getUserById(requestedId);
    if (error || !data?.user) return jsonError("Member account was not found.", 404);
    const id = data.user.id;
    const key = kind => "careersphere-" + kind + "-" + id;
    const [profile, documents, applications, saved] = await Promise.all([
      readSupabaseProfileRow(adminClient, id),
      adminClient.from("user_data").select("data_key,data,updated_at").eq("user_id", id)
        .in("data_key", ["profile","resumes","cover-letters","portfolios"].map(key)),
      adminClient.from("applications").select("id",{count:"exact",head:true}).eq("user_id",id),
      adminClient.from("saved_jobs").select("job_id",{count:"exact",head:true}).eq("user_id",id),
    ]);
    if (documents.error || applications.error || saved.error) return jsonError("Member activity is unavailable.",503);
    const row = kind => documents.data.find(entry => entry.data_key === key(kind));
    const list = value => Array.isArray(value) ? value : [];
    const resumes = list(row("resumes")?.data?.resumes);
    const cvs = resumes.filter(doc => doc?.resumeFormat === "academic-cv").length;
    const profileCompletion = profileProgress(row("profile")?.data || {}).percentage;
    const activity = {
      "Master profile": row("profile") ? "Saved" : "No synced record",
      "Profile completion": `${profileCompletion}%`,
      "Résumés": resumes.length - cvs, "CVs": cvs,
      "Cover letters": list(row("cover-letters")?.data).length,
      Portfolios: list(row("portfolios")?.data?.portfolios).length,
      "Saved jobs": saved.count, Applications: applications.count,
    };
    return NextResponse.json({ user: { ...mapSupabaseUser(data.user, profile), profileCompletion, activity,
      demo: Boolean(data.user.app_metadata?.demo_email) } }, {headers:{"Cache-Control":"private, no-store"}});
  }

  const page = Number(new URL(request.url).searchParams.get("page") || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return jsonError("Invalid page.",400);
  const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 50 });
  if (error) return jsonError("Unable to load Supabase users.", 503);
  return NextResponse.json({ next: data.nextPage || null, users: (data?.users || []).map((user) => mapSupabaseUser(user)) });
}
