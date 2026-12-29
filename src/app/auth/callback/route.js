import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseConfigError, getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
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

function noStoreRedirect(url) {
  return NextResponse.redirect(url, { headers: { "Cache-Control": "private, no-store" } });
}

function loginErrorRedirect(origin, message) {
  return noStoreRedirect(`${origin}/login?error=${encodeURIComponent(message)}`);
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

  const { error: profileUpsertError } = await supabase.from("profiles").upsert(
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
  if (profileUpsertError) {
    console.error("OAuth profiles upsert warning:", profileUpsertError.message);
  }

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

  const { error: userDataUpsertError } = await supabase.from("user_data").upsert(
    {
      user_id: user.id,
      data_key: profileKey,
      data: nextProfile,
      updated_at: now,
    },
    { onConflict: "user_id,data_key" }
  );
  if (userDataUpsertError) {
    console.error("OAuth user_data upsert warning:", userDataUpsertError.message);
  }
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

  const config = getSupabasePublicConfig();
  if (!config) {
    console.error("OAuth callback error:", getSupabaseConfigError());
    return loginErrorRedirect(origin, "Authentication service is not configured.");
  }

  const pendingCookies = [];
  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        pendingCookies.push(...cookiesToSet);
      },
    },
  });

  function redirectWithCookies(url) {
    const response = noStoreRedirect(url);
    for (const { name, value, options } of pendingCookies) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  if (!code) {
    const { data: existing } = await supabase.auth.getUser().catch(() => ({ data: null }));
    if (existing?.user) {
      return redirectWithCookies(`${origin}${next}`);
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

    const { data: profileEntry } = await supabase
      .from("user_data")
      .select("data")
      .eq("user_id", data.user.id)
      .eq("data_key", `careersphere-profile-${data.user.id}`)
      .maybeSingle();
    const { computeProfileCompletion } = await import("@/lib/profileProgress.mjs");
    const completion = computeProfileCompletion(profileEntry?.data).percentage;
    if (completion < 50) {
      return redirectWithCookies(`${origin}/candidate/dashboard?welcomeTour=1`);
    }

    return redirectWithCookies(`${origin}${next}`);
  } catch {
    return loginErrorRedirect(origin, "Unable to complete Google sign-in. Please try again.");
  }
}
