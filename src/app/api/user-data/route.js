import { profileProgress } from "@/lib/profileProgress.mjs";
import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";

const MAX_BODY_LENGTH = 1024 * 1024;
const KEY_PATTERN = /^careersphere-[a-z0-9:_-]{1,190}$/i;

async function getAuthenticatedClient() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) return { supabase: null, user: null };
  return { supabase, user: data.user };
}


export async function GET() {
  try {
    const { supabase, user } = await getAuthenticatedClient();

    if (!user) {
      return jsonError("Please sign in.", 401);
    }

    const { data, error } = await supabase
      .from("user_data")
      .select("data_key, data, updated_at")
      .eq("user_id", user.id);

    if (error) {
      console.error("[GET /api/user-data]", error.code);
      return jsonError("Unable to load your Supabase data.", 503);
    }

    return NextResponse.json({ rows: data || [] });
  } catch (error) {
    console.error("[GET /api/user-data]", error.name, error.message);
    return jsonError("Unable to load your Supabase data.", 503);
  }
}


export async function PUT(request) {
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) return jsonError("User data is too large.", 413);
    const body = JSON.parse(raw);
    const key = String(body?.key || "");
    if (!KEY_PATTERN.test(key) || !Object.hasOwn(body || {}, "value")) {
      return jsonError("Invalid user data entry.", 400);
    }

    const { supabase, user } = await getAuthenticatedClient();
    if (!user) return jsonError("Please sign in.", 401);

    const ownedKey = key.match(
      /^careersphere-(profile|proposals|resumes|portfolios|cover-letters|saved-jobs|saved-searches|applications|history)-(.+)$/
    );
    if (ownedKey && ownedKey[2] !== user.id) {
      return jsonError("Invalid document owner.", 403);
    }

    if (ownedKey?.[1] === "profile" && Object.hasOwn(body, "expectedRevision")) {
      const revision = body.expectedRevision;
      if (revision !== null && (typeof revision !== "string" || !Number.isFinite(Date.parse(revision)))) {
        return jsonError("Invalid profile revision.", 400);
      }
      const write = revision === null
        ? supabase.from("user_data").insert({ user_id: user.id, data_key: key, data: body.value })
        : supabase.from("user_data").update({ data: body.value })
          .eq("user_id", user.id).eq("data_key", key).eq("updated_at", revision);
      const { data: saved, error } = await write.select("updated_at").maybeSingle();
      if (error?.code === "23505" || (!error && !saved)) {
        return jsonError("Your profile changed in another session. Your edits were kept on this device.", 409);
      }
      if (error) return jsonError("Unable to save your profile to Supabase.", 503);
      return NextResponse.json({ success: true, revision: saved.updated_at });
    }

    const collection = key.match(/^careersphere-(resumes|portfolios|cover-letters)-(.+)$/);
    if (collection) {
      const { data, error } = await supabase.from("user_data").select("data")
        .eq("user_id", user.id).eq("data_key", `careersphere-profile-${user.id}`).maybeSingle();
      if (error) return jsonError("Could not check profile completion.", 503);
      const progress = profileProgress(data?.data);
      if (collection[1] !== "portfolios" ? !progress.resumeUnlocked : !progress.portfolioUnlocked) {
        return jsonError("Complete your profile before saving this document.", 403);
      }
    }
    const { error } = await supabase.from("user_data").upsert(
      { user_id: user.id, data_key: key, data: body.value },
      { onConflict: "user_id,data_key" }
    );
    if (error) {
      console.error("[PUT /api/user-data]", error.code, error.message);
      return jsonError("Unable to save your data to Supabase.", 503);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[PUT /api/user-data]", error?.name, error?.message);
    return jsonError("Invalid user data request.", 400);
  }
}

export async function DELETE(request) {
  try {
    const body = await request.json().catch(() => null);
    const key = String(body?.key || "");
    if (!KEY_PATTERN.test(key)) return jsonError("Invalid user data key.", 400);

    const { supabase, user } = await getAuthenticatedClient();
    if (!user) return jsonError("Please sign in.", 401);

    const ownedKey = key.match(
      /^careersphere-(profile|proposals|resumes|portfolios|cover-letters|saved-jobs|saved-searches|applications|history)-(.+)$/
    );
    if (ownedKey && ownedKey[2] !== user.id) {
      return jsonError("Invalid document owner.", 403);
    }

    const { error } = await supabase
      .from("user_data")
      .delete()
      .eq("user_id", user.id)
      .eq("data_key", key);
    if (error) return jsonError("Unable to remove your Supabase data.", 503);

    return NextResponse.json({ success: true });
  } catch {
    return jsonError("Invalid user data request.", 400);
  }
}
