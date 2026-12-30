/**
 * Maps a Supabase Auth user object (and optional public.profiles row) into a
 * sanitized CareerSphere member object.
 *
 * Security rule: role is read strictly from server-controlled app_metadata or
 * the protected public.profiles table—never from client-editable user_metadata.
 */

import {googleAvatar} from "../accountAvatar.mjs";

export function resolveSupabaseRole(supabaseUser, profileRow = null) {
  if (!supabaseUser?.app_metadata?.demo_email && supabaseUser?.app_metadata?.role === "admin") {
    return "admin";
  }

  return "member";
}

export function mapSupabaseUser(supabaseUser, profileRow = null) {
  if (!supabaseUser?.id) return null;

  const meta = supabaseUser.user_metadata || {};
  const email = String(supabaseUser.app_metadata?.demo_email || supabaseUser.email || profileRow?.email || "").trim().toLowerCase();
  const fallbackName = [meta.first_name, meta.last_name].filter(Boolean).join(" ") || "CareerSphere Member";

  return {
    id: String(supabaseUser.id),
    accountPhoto:googleAvatar(supabaseUser),
    name: String(
      profileRow?.full_name ||
        meta.full_name ||
        meta.name ||
        fallbackName
    ).trim(),
    email,
    mobile: String(profileRow?.mobile || meta.mobile || supabaseUser.phone || "").trim(),
    role: resolveSupabaseRole(supabaseUser, profileRow),
    emailVerified: Boolean(
      supabaseUser.email_confirmed_at ||
        supabaseUser.confirmed_at ||
        profileRow?.email_verified
    ),
    mobileVerified: Boolean(supabaseUser.phone_confirmed_at),
    createdAt: supabaseUser.created_at || profileRow?.created_at || new Date().toISOString(),
    updatedAt: supabaseUser.updated_at || profileRow?.updated_at || new Date().toISOString(),
    authProvider: "supabase",
  };
}
