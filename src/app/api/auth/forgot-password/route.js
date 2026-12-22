import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, forgotPasswordSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";
import {
  createOtpChallenge,
  demoAddress,
  isDemoModeMisconfigured,
  isDemoOtpMode,
  issuePasswordResetToken,
  setPasswordResetCookie,
  verifyOtpChallenge,
} from "@/lib/server/demoOtp";

async function findLocalUserByEmail(adminClient, rawEmail) {
  const email = String(rawEmail || "").trim().toLowerCase();
  const demoEmail = demoAddress(email);
  let page = 1;
  while (page <= 10) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 100 });
    if (error || !data?.users?.length) break;
    const found = data.users.find(
      (u) =>
        u.email?.toLowerCase() === demoEmail ||
        u.email?.toLowerCase() === email ||
        u.app_metadata?.demo_email?.toLowerCase() === email
    );
    if (found) return found;
    if (data.users.length < 100) break;
    page += 1;
  }
  return null;
}

export async function POST(request) {
  if (isDemoModeMisconfigured()) {
    return jsonError("Insecure demo authentication mode is not permitted in this environment.", 403);
  }

  const body = await request.json().catch(() => null);
  const action = body?.action || "request";

  const rateScope = action === "verify" ? "auth-forgot-verify" : "auth-forgot-password";
  const rateLimited = await enforceRateLimit(request, rateScope, {
    limit: action === "verify" ? 15 : 10,
    windowSeconds: 3600,
  });
  if (rateLimited) return rateLimited;

  try {
    if (isDemoOtpMode()) {
      if (action === "verify") {
        const parsedEmail = forgotPasswordSchema.safeParse({ email: body?.email });
        if (!parsedEmail.success) {
          return jsonError(formatZodError(parsedEmail.error), 400);
        }
        const challengeId = String(body?.challengeId || "").trim();
        const code = String(body?.code || "").trim();
        if (!challengeId || !/^\d{5}$/.test(code)) {
          return jsonError("Enter the 5-digit verification code.", 400);
        }

        const check = verifyOtpChallenge({
          challengeId,
          purpose: "password_reset",
          email: parsedEmail.data.email,
          otp: code,
        });
        if (!check.ok) {
          return jsonError(check.message, check.status);
        }

        const adminClient = getSupabaseAdminClient();
        if (!adminClient) return jsonError("Authentication service unavailable.", 503);
        const user = await findLocalUserByEmail(adminClient, parsedEmail.data.email);
        if (!user || user.app_metadata?.role === "admin") {
          return jsonError("Unable to verify recovery request for this email.", 400);
        }

        const resetToken = issuePasswordResetToken({
          userId: user.id,
          email: parsedEmail.data.email,
        });
        const response = NextResponse.json({
          success: true,
          demoMode: true,
          resetPath: "/reset-password?demo=1",
          message: "OTP verified. You may now set a new password.",
        });
        return setPasswordResetCookie(response, resetToken);
      }

      // action === "request" or "resend"
      const parsed = forgotPasswordSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(formatZodError(parsed.error), 400);
      }

      const challenge = createOtpChallenge({
        purpose: "password_reset",
        email: parsed.data.email,
      });

      return NextResponse.json({
        success: true,
        demoMode: true,
        email: parsed.data.email,
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        message: "Demo Mode: No message was sent. Use OTP 12345 to reset your password.",
      });
    }

    // Production / real email mode
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${new URL(request.url).origin}/auth/confirm?type=recovery&next=/reset-password`,
    });
    if (error) {
      return jsonError(error.message || "Unable to send password reset email.", 400);
    }

    return NextResponse.json({
      success: true,
      demoMode: false,
      message: "If an account exists for this email, a password recovery link has been sent.",
    });
  } catch (err) {
    console.error("Password reset request error:", err);
    return jsonError("Unable to request a password reset.", 500);
  }
}
