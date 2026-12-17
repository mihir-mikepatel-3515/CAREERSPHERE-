import { NextResponse } from "next/server";
import { createClient as createSupabaseServiceClient } from "@supabase/supabase-js";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";

const LEGACY_AUTH_COOKIE_NAME = "cs_auth_token";

export function sanitizeServerUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) return null;
  return createSupabaseServiceClient(url, secretKey, {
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
      return mapSupabaseUser(data.user, profileRow);
    }
  } catch {
    // Invalid or unavailable Supabase sessions are unauthenticated.
  }
  return null;
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}
