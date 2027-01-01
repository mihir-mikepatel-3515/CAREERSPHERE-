import { NextResponse } from "next/server";
import { getAdminSessionUser, getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";
import { DEFAULT_MAX_PROFILES_PER_ACCOUNT } from "@/lib/multiProfile.mjs";

export async function GET(request) {
  const sessionUser = await getAdminSessionUser(request);
  if (sessionUser?.role !== "admin") {
    return jsonError("Administrator sign-in required.", sessionUser ? 403 : 401);
  }
  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return jsonError("Supabase admin client unavailable.", 503);

  const [accountsRes, profilesRes] = await Promise.all([
    adminClient.from("profiles").select("id", { count: "exact", head: true }),
    adminClient.from("career_profiles")
      .select("id,user_id,status,completion_percentage,profile_name,updated_at"),
  ]);

  if (profilesRes.error) {
    console.error("[GET /api/admin/profiles]", profilesRes.error.message);
    return jsonError("Unable to load career profile statistics.", 503);
  }

  const rows = profilesRes.data || [];
  const availableProfiles = rows.filter((r) => r.status === "available").length;
  const archivedProfiles = rows.filter((r) => r.status === "archived").length;
  const totalCompletion = rows.reduce((sum, r) => sum + (Number(r.completion_percentage) || 0), 0);
  const averageCompletion = rows.length ? Math.round(totalCompletion / rows.length) : 0;

  const perAccount = new Map();
  for (const r of rows) {
    perAccount.set(r.user_id, (perAccount.get(r.user_id) || 0) + 1);
  }
  const totalAccounts = accountsRes.count ?? perAccount.size;

  return NextResponse.json({
    settings: {
      multiProfileEnabled: true,
      maxProfilesPerAccount: DEFAULT_MAX_PROFILES_PER_ACCOUNT,
      duplicationEnabled: true,
      versionHistoryEnabled: true,
      archivedRetention: "indefinite",
    },
    stats: {
      totalAccounts,
      totalProfiles: rows.length,
      availableProfiles,
      archivedProfiles,
      averageProfilesPerAccount: totalAccounts ? Number((rows.length / totalAccounts).toFixed(2)) : 0,
      averageCompletion,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
