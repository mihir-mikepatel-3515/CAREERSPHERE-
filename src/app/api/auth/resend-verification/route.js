import { NextResponse } from "next/server";
import { signActionToken } from "@/lib/authToken";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const user = await getRequestSessionUser(request);
    if (!user) {
      return jsonError("Please sign in first.", 401);
    }

    const token = await signActionToken({
      purpose: "verify_email",
      userId: user.id,
      email: user.email,
      ttlSeconds: 60 * 60 * 24,
    });

    return NextResponse.json({
      success: true,
      message: "Verification token generated.",
      verificationToken: token,
      verificationPath: `/verify-email?token=${encodeURIComponent(token)}`,
    });
  } catch (err) {
    console.error("Resend verification error:", err);
    return jsonError("Unable to issue verification link.", 500);
  }
}
