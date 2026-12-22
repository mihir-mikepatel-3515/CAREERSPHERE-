import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, forgotPasswordSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";
import { demoAddress, demoEnabled } from "@/lib/server/demoRegistration";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "auth-forgot-password", { limit: 5, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  try {
    const parsed = forgotPasswordSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const supabase = await createSupabaseServerClient();
    const recoveryEmail = demoEnabled()
      ? demoAddress(parsed.data.email)
      : parsed.data.email;
    const { error } = await supabase.auth.resetPasswordForEmail(recoveryEmail, {
      redirectTo: `${new URL(request.url).origin}/auth/confirm?type=recovery&next=/reset-password`,
    });
    if (error) {
      return jsonError(error.message || "Unable to send password reset email.", 400);
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists for this email, a password recovery link has been sent.",
    });
  } catch (err) {
    console.error("Supabase password reset request error:", err);
    return jsonError("Unable to request a password reset.", 500);
  }
}
