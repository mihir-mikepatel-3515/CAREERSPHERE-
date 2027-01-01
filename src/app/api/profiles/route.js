import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { createProfileSchema, DEFAULT_MAX_PROFILES_PER_ACCOUNT } from "@/lib/multiProfile.mjs";

export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const profileKey = `careersphere-profile-${user.id}`;
  const resumesKey = `careersphere-resumes-${user.id}`;
  const lettersKey = `careersphere-cover-letters-${user.id}`;
  const portfoliosKey = `careersphere-portfolios-${user.id}`;

  let [profilesRes, prefsRes, userDataRes, savedJobsRes, appsRes] = await Promise.all([
    db.from("career_profiles")
      .select("id,user_id,profile_name,professional_title,description,photo_path,status,completion_percentage,profile_data,is_default,created_at,updated_at,last_accessed_at,archived_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    db.from("user_preferences").select("active_profile_id,preferences").eq("user_id", user.id).maybeSingle(),
    db.from("user_data").select("data_key,data").eq("user_id", user.id)
      .in("data_key", [profileKey, resumesKey, lettersKey, portfoliosKey]),
    db.from("saved_jobs").select("job_id", { count: "exact", head: true }).eq("user_id", user.id),
    db.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  if (profilesRes.error) {
    console.error("[GET /api/profiles]", profilesRes.error.message);
    return jsonError("Unable to load career profiles.", 503);
  }

  let rows = profilesRes.data || [];
  let activeProfileId = prefsRes.data?.active_profile_id || null;

  // Auto-create a default profile for brand-new users seamlessly
  if (rows.length === 0) {
    const legacy = userDataRes.data?.find((r) => r.data_key === profileKey)?.data || {};
    const pct = profileProgress(legacy).percentage;
    const headline = String(legacy?.professionalHeadline || "").trim();
    const { data: created, error: cErr } = await db.from("career_profiles").insert({
      user_id: user.id,
      profile_name: headline ? headline.slice(0, 80) : "Default Career Profile",
      professional_title: headline.slice(0, 160),
      description: "Primary career profile.",
      photo_path: String(legacy?.personalInfo?.profilePhoto || ""),
      status: "available",
      completion_percentage: pct,
      profile_data: legacy,
      is_default: true,
    }).select("id,user_id,profile_name,professional_title,description,photo_path,status,completion_percentage,profile_data,is_default,created_at,updated_at,last_accessed_at,archived_at").single();
    if (cErr || !created) {
      return jsonError("Unable to initialize your default profile.", 503);
    }
    rows = [created];
    activeProfileId = created.id;
    await db.from("user_preferences").upsert({
      user_id: user.id,
      active_profile_id: created.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
  }

  if (!activeProfileId || !rows.some((r) => r.id === activeProfileId && r.status === "available")) {
    const fallback = rows.find((r) => r.status === "available") || rows[0];
    activeProfileId = fallback?.id || null;
  }

  // Sync active profile row completion dynamically with canonical profileProgress()
  const activeUserData = userDataRes.data?.find((r) => r.data_key === profileKey)?.data;
  const resumes = userDataRes.data?.find((r) => r.data_key === resumesKey)?.data?.resumes || [];
  const rawLetters = userDataRes.data?.find((r) => r.data_key === lettersKey)?.data;
  const coverLetters = Array.isArray(rawLetters?.coverLetters) ? rawLetters.coverLetters : Array.isArray(rawLetters) ? rawLetters : [];
  const rawPortfolios = userDataRes.data?.find((r) => r.data_key === portfoliosKey)?.data;
  const portfolios = Array.isArray(rawPortfolios?.portfolios) ? rawPortfolios.portfolios : Array.isArray(rawPortfolios) ? rawPortfolios : [];

  const summaries = rows.map((row) => {
    const dataToScore = row.id === activeProfileId && activeUserData ? activeUserData : row.profile_data || {};
    const pct = profileProgress(dataToScore).percentage;
    const isActive = row.id === activeProfileId;
    return {
      id: row.id,
      profileName: row.profile_name,
      professionalTitle: row.professional_title || "",
      description: row.description || "",
      photoPath: (isActive ? activeUserData?.personalInfo?.profilePhoto : row.photo_path) || "",
      status: row.status,
      isDefault: Boolean(row.is_default),
      isActive,
      completionPercentage: pct,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastAccessedAt: row.last_accessed_at,
      archivedAt: row.archived_at,
      counts: {
        resumes: isActive ? resumes.length : 0,
        coverLetters: isActive ? coverLetters.length : 0,
        portfolios: isActive ? portfolios.length : 0,
        savedJobs: isActive ? (savedJobsRes.count || 0) : 0,
        applications: isActive ? (appsRes.count || 0) : 0,
      },
    };
  });

  const totalDocuments = resumes.length + coverLetters.length + portfolios.length;
  return NextResponse.json({
    activeProfileId,
    maxProfiles: DEFAULT_MAX_PROFILES_PER_ACCOUNT,
    summary: {
      totalProfiles: summaries.length,
      availableProfiles: summaries.filter((p) => p.status === "available").length,
      archivedProfiles: summaries.filter((p) => p.status === "archived").length,
      totalDocuments,
    },
    profiles: summaries,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return jsonError("JSON required.", 415);
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const rawBody = await request.json().catch(() => null);
  const parsed = createProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid profile details.", 400);
  }

  // Enforce max profiles per account server-side
  const { count, error: cntErr } = await db.from("career_profiles")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (cntErr) return jsonError("Unable to verify profile limit.", 503);
  if ((count || 0) >= DEFAULT_MAX_PROFILES_PER_ACCOUNT) {
    return jsonError(`Maximum of ${DEFAULT_MAX_PROFILES_PER_ACCOUNT} profiles per account reached.`, 400);
  }

  const { profileName, professionalTitle, description, mode, sourceProfileId, activate } = parsed.data;
  let initialData = {};
  let initialPhoto = "";

  if (mode === "duplicate") {
    if (!sourceProfileId) {
      return jsonError("Choose a source profile to duplicate.", 400);
    }
    const { data: source, error: srcErr } = await db.from("career_profiles")
      .select("id,profile_data,photo_path")
      .eq("id", sourceProfileId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (srcErr || !source) return jsonError("Source profile not found.", 404);
    initialData = source.profile_data && typeof source.profile_data === "object"
      ? JSON.parse(JSON.stringify(source.profile_data))
      : {};
    initialPhoto = source.photo_path || initialData?.personalInfo?.profilePhoto || "";
  }

  const pct = profileProgress(initialData).percentage;
  const { data: created, error: insErr } = await db.from("career_profiles").insert({
    user_id: user.id,
    profile_name: profileName,
    professional_title: professionalTitle || String(initialData?.professionalHeadline || "").slice(0, 160),
    description,
    photo_path: initialPhoto,
    status: "available",
    completion_percentage: pct,
    profile_data: initialData,
    is_default: (count || 0) === 0,
  }).select("id,profile_name,professional_title,description,photo_path,status,completion_percentage,is_default,created_at,updated_at,last_accessed_at,archived_at").single();

  if (insErr || !created) {
    console.error("[POST /api/profiles]", insErr?.message);
    return jsonError("Unable to create career profile.", 503);
  }

  if (activate) {
    // Save current active profile's live user_data before switching
    const { data: prevPref } = await db.from("user_preferences").select("active_profile_id").eq("user_id", user.id).maybeSingle();
    const profileKey = `careersphere-profile-${user.id}`;
    const { data: liveRow } = await db.from("user_data").select("data").eq("user_id", user.id).eq("data_key", profileKey).maybeSingle();
    if (prevPref?.active_profile_id && liveRow?.data) {
      await db.from("career_profiles").update({
        profile_data: liveRow.data,
        completion_percentage: profileProgress(liveRow.data).percentage,
        photo_path: String(liveRow.data?.personalInfo?.profilePhoto || ""),
        updated_at: new Date().toISOString(),
      }).eq("id", prevPref.active_profile_id).eq("user_id", user.id);
    }

    await db.from("user_preferences").upsert({
      user_id: user.id,
      active_profile_id: created.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

    await db.from("user_data").upsert({
      user_id: user.id,
      data_key: profileKey,
      data: initialData,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,data_key" });
  }

  return NextResponse.json({
    success: true,
    profile: {
      id: created.id,
      profileName: created.profile_name,
      professionalTitle: created.professional_title,
      description: created.description,
      photoPath: created.photo_path,
      status: created.status,
      isActive: activate,
      completionPercentage: pct,
      createdAt: created.created_at,
      updatedAt: created.updated_at,
    },
  }, { status: 201 });
}
