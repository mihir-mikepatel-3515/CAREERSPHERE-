import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator sign-in required.", 401);
  const includeResolved = new URL(request.url).searchParams.get("resolved") === "true";
  try {
    const supabase = createSupabaseAdminClient();
    let query = supabase.from("job_reports")
      .select("id,user_id,job_id,reason,created_at,resolved,job:jobs(title,company,source_name)")
      .order("created_at", { ascending: false }).limit(1000);
    if (!includeResolved) query = query.eq("resolved", false);
    const { data, error } = await query;
    if (error) throw error;
    return Response.json({ success: true, reports: data || [] });
  } catch (error) {
    console.error("Admin job reports load failed:", error);
    return jsonError("Unable to load the job report queue.", 503);
  }
}

export async function PATCH(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator sign-in required.", 401);
  const parsed = z.object({ id: z.string().uuid(), resolved: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid report update.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("job_reports").update({ resolved: parsed.data.resolved })
      .eq("id", parsed.data.id).select("id,resolved").maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Report not found.", 404);
    return Response.json({ success: true, report: data });
  } catch (error) {
    console.error("Admin report update failed:", error);
    return jsonError("Unable to update this report.", 503);
  }
}
