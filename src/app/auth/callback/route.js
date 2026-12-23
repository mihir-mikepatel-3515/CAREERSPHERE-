import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { createEmptyMasterProfile } from "@/lib/masterProfileSchema";

function getSafeRedirectPath(candidate) {
  if (
    typeof candidate === "string" &&
    candidate.startsWith("/candidate/") &&
    !/[\\\x00-\x1f]/.test(candidate)
  ) {
    return candidate;
  }
  return "/candidate/dashboard";
}

function loginErrorRedirect(origin, message) {
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
}

async function syncCandidateProfile(supabase, user) {
  if (!supabase || !user?.id) return;

  const meta = user.user_metadata || {};
  const email = String(user.email || "").trim().toLowerCase();
  const fullName = String(
    meta.full_name ||
      meta.name ||
      [meta.first_name, meta.last_name].filter(Boolean).join(" ") ||
      ""
  ).trim();
  const avatarUrl = String(meta.avatar_url || meta.picture || "").trim();
  const now = new Date().toISOString();

  // 1. Idempotently upsert public.profiles (never elevate role from OAuth metadata).
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", user.id)
    .maybeSingle();

  const safeFullName = existingProfile?.full_name || fullName || "CareerSphere Member";
  const safeRole = existingProfile?.role === "admin" ? "admin" : "member";

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: existingProfile?.email || email,
      full_name: safeFullName,
      role: safeRole,
      email_verified: true,
      updated_at: now,
    },
    { onConflict: "id" }
  );

  // 2. Idempotently create or backfill Master Profile in public.user_data without overwriting manual edits.
  const profileKey = `careersphere-profile-${user.id}`;
  const { data: existingUserData } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", user.id)
    .eq("data_key", profileKey)
    .maybeSingle();

  const baseProfile = existingUserData?.data && typeof existingUserData.data === "object"
    ? existingUserData.data
    : createEmptyMasterProfile();

  const currentInfo = baseProfile.personalInfo || {};
  const nextInfo = {
    ...currentInfo,
    fullName: currentInfo.fullName || fullName,
    email: currentInfo.email || email,
    profilePhoto: currentInfo.profilePhoto || avatarUrl,
  };

  const nextProfile = {
    ...baseProfile,
    personalInfo: nextInfo,
    updatedAt: baseProfile.updatedAt || now,
  };

  await supabase.from("user_data").upsert(
    {
      user_id: user.id,
      data_key: profileKey,
      data: nextProfile,
      updated_at: now,
    },
    { onConflict: "user_id,data_key" }
  );
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const next = getSafeRedirectPath(searchParams.get("next"));

  if (oauthError) {
    const cancelled = oauthError === "access_denied";
    return loginErrorRedirect(
      origin,
      cancelled
        ? "Google sign-in was cancelled."
        : "Google sign-in could not be completed. Please try again."
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return loginErrorRedirect(origin, "Authentication service is not configured.");
  }

  if (!code) {
    const { data: existing } = await supabase.auth.getUser().catch(() => ({ data: null }));
    if (existing?.user) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    return loginErrorRedirect(origin, "Missing authorization code. Please try signing in again.");
  }

  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.user) {
      return loginErrorRedirect(
        origin,
        "Your Google sign-in session expired or could not be verified. Please try again."
      );
    }

    await syncCandidateProfile(supabase, data.user).catch((err) => {
      console.error("OAuth profile sync warning:", err?.message || "sync_failed");
    });

    return NextResponse.redirect(`${origin}${next}`);
  } catch {
    return loginErrorRedirect(origin, "Unable to complete Google sign-in. Please try again.");
  }
}
