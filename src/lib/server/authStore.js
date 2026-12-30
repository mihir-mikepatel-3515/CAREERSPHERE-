import { NextResponse } from "next/server";
import { cookies as nextCookies } from "next/headers";
import { createClient as createSupabaseServiceClient } from "@supabase/supabase-js";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseServerConfig } from "@/lib/supabase/server-config.mjs";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/server/adminSession";

const LEGACY_AUTH_COOKIE_NAME = "cs_auth_token";

export function sanitizeServerUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    accountPhoto:user.accountPhoto || "",
    email: user.email,
    mobile: user.mobile || "",
    role: user.role === "admin" ? "admin" : "member",
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function clearAuthCookie(response) {
  response.cookies.set(LEGACY_AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export function getSupabaseAdminClient() {
  const config = getSupabaseServerConfig();
  if (!config) return null;
  return createSupabaseServiceClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function readSupabaseProfileRow(supabase, userId) {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, mobile, role, email_verified, ai_preferences, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle();
    if (error) return null;
    return data || null;
  } catch {
    return null;
  }
}

export async function getRequestSessionUser(_request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) {
      const profileRow = await readSupabaseProfileRow(supabase, data.user.id);
      const mapped = mapSupabaseUser(data.user, profileRow);
      if (mapped?.role === "admin") return null;
      return mapped;
    }
  } catch {
    // Invalid or unavailable Supabase sessions are unauthenticated.
  }
  return null;
}

export async function getAdminSessionUser(request) {
  try {
    let token = request?.cookies?.get?.(ADMIN_SESSION_COOKIE)?.value;
    if (!token) {
      const store = await nextCookies();
      token = store.get(ADMIN_SESSION_COOKIE)?.value;
    }
    const payload = await verifyAdminSessionToken(token);
    if (!payload?.sub) return null;

    const adminClient = getSupabaseAdminClient();
    if (!adminClient) return null;
    const { data, error } = await adminClient.auth.admin.getUserById(payload.sub);
    if (error || !data?.user) return null;
    if (data.user.banned_until && new Date(data.user.banned_until).getTime() > Date.now()) {
      return null;
    }
    const profileRow = await readSupabaseProfileRow(adminClient, data.user.id);
    const mapped = mapSupabaseUser(data.user, profileRow);
    if (!mapped || mapped.role !== "admin") return null;
    return mapped;
  } catch {
    return null;
  }
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}
