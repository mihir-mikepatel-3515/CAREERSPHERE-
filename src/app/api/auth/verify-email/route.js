import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";

const ALLOWED_OTP_TYPES = new Set(["signup", "email", "email_change"]);

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const tokenHash = String(body?.token_hash || body?.token || "").trim();
    const type = String(body?.type || "signup").trim();
    if (!tokenHash || !ALLOWED_OTP_TYPES.has(type)) {
      return jsonError("Verification link is invalid or has expired.", 400);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      return jsonError(error.message || "Verification link is invalid or has expired.", 400);
    }

    return NextResponse.json({
      success: true,
      user: mapSupabaseUser(data?.user),
      message: "Email verified successfully.",
    });
  } catch (err) {
    console.error("Supabase email verification error:", err);
    return jsonError("Unable to verify email.", 500);
  }
}
