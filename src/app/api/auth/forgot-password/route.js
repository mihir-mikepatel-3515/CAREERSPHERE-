import { NextResponse } from "next/server";
import { signActionToken } from "@/lib/authToken";
import { formatZodError, forgotPasswordSchema } from "@/lib/authValidation";
import { findServerUserByEmail, jsonError } from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { email } = parsed.data;
    const user = findServerUserByEmail(email, "member");

    if (!user) {
      return jsonError("No account was found with that email address.", 404);
    }

    const resetToken = await signActionToken({
      purpose: "reset_password",
      userId: user.id,
      email: user.email,
      ttlSeconds: 1800, // 30 minutes
    });

    return NextResponse.json({
      success: true,
      message: "Password reset link issued (valid for 30 minutes).",
      resetToken,
      resetPath: `/reset-password?token=${encodeURIComponent(resetToken)}`,
      email: user.email,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return jsonError("Unable to create reset token.", 500);
  }
}
