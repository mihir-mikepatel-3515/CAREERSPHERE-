import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, passwordSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getRequestSessionUser,
  getSupabaseAdminClient,
  jsonError,
} from "@/lib/server/authStore";
import {
  PW_RESET_COOKIE,
  clearPasswordResetCookie,
  consumePasswordResetJti,
  isDemoModeMisconfigured,
  isDemoOtpMode,
  verifyPasswordResetToken,
} from "@/lib/server/demoOtp";

const resetSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "New password and confirm password do not match.",
  });

export async function GET(request) {
  if (isDemoModeMisconfigured()) {
    return jsonError("Insecure demo authentication mode is not permitted.", 403);
  }
  const cookieToken = request.cookies.get(PW_RESET_COOKIE)?.value;
  if (isDemoOtpMode() && cookieToken) {
    const payload = verifyPasswordResetToken(cookieToken);
    if (payload) {
      return NextResponse.json({ ready: true, demoMode: true });
    }
  }
  const sessionUser = await getRequestSessionUser(request);
  if (sessionUser) {
    return NextResponse.json({ ready: true, demoMode: false });
  }
  return jsonError("The password recovery session is missing or expired.", 401);
}

export async function POST(request) {
  if (isDemoModeMisconfigured()) {
    return jsonError("Insecure demo authentication mode is not permitted.", 403);
  }

  try {
    const cookieToken = request.cookies.get(PW_RESET_COOKIE)?.value;
    const demoPayload = isDemoOtpMode() && cookieToken ? verifyPasswordResetToken(cookieToken) : null;
    const sessionUser = demoPayload ? null : await getRequestSessionUser(request);

    if (!demoPayload && !sessionUser) {
      return jsonError("The password recovery session is missing or expired.", 401);
    }

    const targetUserId = demoPayload?.sub || sessionUser?.id;
    const rateLimited = await enforceRateLimit(request, "auth-reset-password", {
      limit: 10,
      windowSeconds: 3600,
      userId: targetUserId,
    });
    if (rateLimited) return rateLimited;

    const parsed = resetSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    if (demoPayload) {
      const adminClient = getSupabaseAdminClient();
      if (!adminClient) return jsonError("Authentication service unavailable.", 503);

      const { data: updated, error } = await adminClient.auth.admin.updateUserById(targetUserId, {
        password: parsed.data.newPassword,
      });
      if (error || !updated?.user) {
        return jsonError(error?.message || "Unable to reset password.", 400);
      }

      consumePasswordResetJti(demoPayload.jti);
      await adminClient.auth.admin.signOut(targetUserId).catch(() => null);

      const response = NextResponse.json({
        success: true,
        message: "Password reset successfully.",
      });
      return clearPasswordResetCookie(response);
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.data.newPassword,
    });
    if (error) {
      return jsonError(error.message || "Unable to reset password.", 400);
    }

    // Revoke refresh tokens for the recovery session and other sessions.
    const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
    if (signOutError) {
      console.error("Password changed but session revocation failed:", signOutError.code);
      await supabase.auth.signOut({ scope: "local" });
    }

    return NextResponse.json({
      success: true,
      message: "Password reset successfully.",
    });
  } catch (err) {
    console.error("Password reset error:", err);
    return jsonError("Unable to reset password.", 500);
  }
}
