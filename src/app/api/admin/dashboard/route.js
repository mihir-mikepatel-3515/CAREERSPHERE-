import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { mapAdminJob } from "@/lib/jobs/admin";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator sign-in required.", 401);
  try {
    const supabase = createSupabaseAdminClient();
    const [allJobs, activeJobs, remoteJobs, categories, recentJobs, unresolvedReports, members] = await Promise.all([
      supabase.from("jobs").select("id", { count: "exact", head: true }),
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").eq("remote", true),
      supabase.from("job_categories").select("id", { count: "exact", head: true }),
      supabase.from("jobs").select("*").order("created_at", { ascending: false }).limit(8),
      supabase.from("job_reports").select("id", { count: "exact", head: true }).eq("resolved", false),
      supabase.from("profiles").select("id", {count:"exact",head:true}),
    ]);
    const error = members.error || allJobs.error || activeJobs.error || remoteJobs.error || categories.error || recentJobs.error || unresolvedReports.error;
    if (error) throw error;
    return Response.json({
      success: true,
      stats: {
        members: members.count,
        totalJobs: allJobs.count || 0,
        activeJobs: activeJobs.count || 0,
        remoteJobs: remoteJobs.count || 0,
        categories: categories.count || 0,
        unresolvedReports: unresolvedReports.count || 0,
      },
      recentJobs: (recentJobs.data || []).map(mapAdminJob),
    });
  } catch (error) {
    console.error("Admin dashboard query failed:", error);
    return jsonError("Unable to load Supabase dashboard data. Apply all database migrations.", 503);
  }
}
