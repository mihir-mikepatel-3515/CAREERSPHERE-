import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";
import { profileProgress } from "@/lib/profileProgress.mjs";
import {
  deleteProfileSchema,
  sanitizeProfileForExport,
  updateProfileMetaSchema,
} from "@/lib/multiProfile.mjs";

const uuidSchema = z.string().uuid();

async function createSnapshot(db, userId, profileId, data, summary) {
  const { data: latest } = await db.from("profile_versions")
    .select("version_number")
    .eq("profile_id", profileId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVersion = (latest?.version_number || 0) + 1;
  await db.from("profile_versions").insert({
    profile_id: profileId,
    version_number: nextVersion,
    profile_snapshot: data || {},
    change_summary: summary || "Profile snapshot",
    created_by: userId,
  });
  return nextVersion;
}

export async function GET(request, { params }) {
  const { profileId } = await params;
  if (!uuidSchema.safeParse(profileId).success) return jsonError("Invalid profile ID.", 400);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const { data: row, error } = await db.from("career_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !row) return jsonError("Career profile not found.", 404);

  const isExport = new URL(request.url).searchParams.get("export") === "1";
  if (isExport) {
    const payload = sanitizeProfileForExport(row);
    const safeName = String(row.profile_name || "profile").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 48);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${safeName}_Career_Profile.json"`,
      },
    });
  }

  return NextResponse.json({
    profile: {
      id: row.id,
      profileName: row.profile_name,
      professionalTitle: row.professional_title,
      description: row.description,
      photoPath: row.photo_path,
      status: row.status,
      completionPercentage: profileProgress(row.profile_data || {}).percentage,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      archivedAt: row.archived_at,
      data: row.profile_data || {},
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request, { params }) {
  const { profileId } = await params;
  if (!uuidSchema.safeParse(profileId).success) return jsonError("Invalid profile ID.", 400);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError("JSON required.", 415);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const parsed = updateProfileMetaSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid update.", 400);

  const { data: target, error: tErr } = await db.from("career_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (tErr || !target) return jsonError("Career profile not found.", 404);

  const profileKey = `careersphere-profile-${user.id}`;
  const now = new Date().toISOString();
  const { action, profileName, professionalTitle, description, versionId, changeSummary } = parsed.data;

  // Flush current active user_data into its career_profiles row before switching/archiving/resetting
  async function flushCurrentActive() {
    const { data: pref } = await db.from("user_preferences").select("active_profile_id").eq("user_id", user.id).maybeSingle();
    const { data: live } = await db.from("user_data").select("data").eq("user_id", user.id).eq("data_key", profileKey).maybeSingle();
    if (pref?.active_profile_id && live?.data) {
      await db.from("career_profiles").update({
        profile_data: live.data,
        completion_percentage: profileProgress(live.data).percentage,
        photo_path: String(live.data?.personalInfo?.profilePhoto || ""),
        updated_at: now,
      }).eq("id", pref.active_profile_id).eq("user_id", user.id);
    }
    return pref?.active_profile_id || null;
  }

  if (action === "rename") {
    if (!profileName) return jsonError("Enter a profile name.", 400);
    await db.from("career_profiles").update({
      profile_name: profileName,
      professional_title: professionalTitle ?? target.professional_title,
      description: description ?? target.description,
      updated_at: now,
    }).eq("id", profileId).eq("user_id", user.id);
    return NextResponse.json({ success: true });
  }

  if (action === "activate") {
    if (target.status !== "available") return jsonError("Restore this archived profile before activating it.", 400);
    await flushCurrentActive();
    // Re-read fresh target after flush
    const { data: fresh } = await db.from("career_profiles").select("profile_data").eq("id", profileId).eq("user_id", user.id).single();
    await db.from("career_profiles").update({ last_accessed_at: now }).eq("id", profileId).eq("user_id", user.id);
    await db.from("user_preferences").upsert({ user_id: user.id, active_profile_id: profileId, updated_at: now }, { onConflict: "user_id" });
    await db.from("user_data").upsert({
      user_id: user.id,
      data_key: profileKey,
      data: fresh?.profile_data || {},
      updated_at: now,
    }, { onConflict: "user_id,data_key" });
    return NextResponse.json({ success: true, activeProfileId: profileId });
  }

  if (action === "archive") {
    const activeId = await flushCurrentActive();
    await db.from("career_profiles").update({
      status: "archived",
      archived_at: now,
      updated_at: now,
    }).eq("id", profileId).eq("user_id", user.id);
    if (activeId === profileId) {
      const { data: next } = await db.from("career_profiles")
        .select("id,profile_data")
        .eq("user_id", user.id)
        .eq("status", "available")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      await db.from("user_preferences").upsert({ user_id: user.id, active_profile_id: next?.id || null, updated_at: now }, { onConflict: "user_id" });
      await db.from("user_data").upsert({
        user_id: user.id,
        data_key: profileKey,
        data: next?.profile_data || {},
        updated_at: now,
      }, { onConflict: "user_id,data_key" });
    }
    return NextResponse.json({ success: true });
  }

  if (action === "restore") {
    await db.from("career_profiles").update({
      status: "available",
      archived_at: null,
      updated_at: now,
    }).eq("id", profileId).eq("user_id", user.id);
    return NextResponse.json({ success: true });
  }

  if (action === "snapshot") {
    const activeId = await flushCurrentActive();
    const { data: fresh } = await db.from("career_profiles").select("profile_data").eq("id", profileId).eq("user_id", user.id).single();
    const ver = await createSnapshot(db, user.id, profileId, fresh?.profile_data || {}, changeSummary || (activeId === profileId ? "Saved snapshot" : "Manual snapshot"));
    return NextResponse.json({ success: true, versionNumber: ver });
  }

  if (action === "restore_version") {
    if (!versionId) return jsonError("Choose a version to restore.", 400);
    const { data: verRow } = await db.from("profile_versions")
      .select("id,version_number,profile_snapshot")
      .eq("id", versionId)
      .eq("profile_id", profileId)
      .maybeSingle();
    if (!verRow) return jsonError("Version not found.", 404);
    const snapshot = verRow.profile_snapshot || {};
    const pct = profileProgress(snapshot).percentage;
    const newVer = await createSnapshot(db, user.id, profileId, snapshot, `Restored from v${verRow.version_number}`);
    await db.from("career_profiles").update({
      profile_data: snapshot,
      completion_percentage: pct,
      photo_path: String(snapshot?.personalInfo?.profilePhoto || ""),
      updated_at: now,
    }).eq("id", profileId).eq("user_id", user.id);
    const { data: pref } = await db.from("user_preferences").select("active_profile_id").eq("user_id", user.id).maybeSingle();
    if (pref?.active_profile_id === profileId) {
      await db.from("user_data").upsert({ user_id: user.id, data_key: profileKey, data: snapshot, updated_at: now }, { onConflict: "user_id,data_key" });
    }
    return NextResponse.json({ success: true, versionNumber: newVer });
  }

  if (action === "reset") {
    // Archive current profile safely & create a brand-new blank profile at 0%
    await flushCurrentActive();
    const { data: freshTarget } = await db.from("career_profiles").select("profile_data").eq("id", profileId).eq("user_id", user.id).single();
    await createSnapshot(db, user.id, profileId, freshTarget?.profile_data || {}, "Archived before Reset & Recreate");
    await db.from("career_profiles").update({ status: "archived", archived_at: now, updated_at: now }).eq("id", profileId).eq("user_id", user.id);

    const newName = profileName || "New Career Profile";
    const { data: created, error: cErr } = await db.from("career_profiles").insert({
      user_id: user.id,
      profile_name: newName,
      professional_title: professionalTitle || "",
      description: description || "Created fresh via Reset & Recreate.",
      photo_path: "",
      status: "available",
      completion_percentage: 0,
      profile_data: {},
      is_default: false,
    }).select("id").single();
    if (cErr || !created) return jsonError("Unable to create fresh profile after archiving.", 503);

    await db.from("user_preferences").upsert({ user_id: user.id, active_profile_id: created.id, updated_at: now }, { onConflict: "user_id" });
    await db.from("user_data").upsert({ user_id: user.id, data_key: profileKey, data: {}, updated_at: now }, { onConflict: "user_id,data_key" });
    return NextResponse.json({ success: true, activeProfileId: created.id });
  }

  return jsonError("Unsupported action.", 400);
}

export async function DELETE(request, { params }) {
  const { profileId } = await params;
  if (!uuidSchema.safeParse(profileId).success) return jsonError("Invalid profile ID.", 400);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const parsed = deleteProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Type the profile name to confirm.", 400);

  const { data: target } = await db.from("career_profiles")
    .select("id,profile_name")
    .eq("id", profileId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!target) return jsonError("Career profile not found.", 404);

  if (parsed.data.confirmName !== target.profile_name) {
    return jsonError("Profile name confirmation does not match.", 400);
  }

  const { count } = await db.from("career_profiles")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if ((count || 0) <= 1) {
    return jsonError("Create another profile before permanently deleting your last profile.", 400);
  }

  const { data: pref } = await db.from("user_preferences").select("active_profile_id").eq("user_id", user.id).maybeSingle();
  await db.from("career_profiles").delete().eq("id", profileId).eq("user_id", user.id);

  if (pref?.active_profile_id === profileId) {
    const { data: next } = await db.from("career_profiles")
      .select("id,profile_data")
      .eq("user_id", user.id)
      .eq("status", "available")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const now = new Date().toISOString();
    await db.from("user_preferences").upsert({ user_id: user.id, active_profile_id: next?.id || null, updated_at: now }, { onConflict: "user_id" });
    await db.from("user_data").upsert({
      user_id: user.id,
      data_key: `careersphere-profile-${user.id}`,
      data: next?.profile_data || {},
      updated_at: now,
    }, { onConflict: "user_id,data_key" });
  }

  return NextResponse.json({ success: true });
}
