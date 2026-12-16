import { NextResponse } from "next/server";
import { verifyActionToken } from "@/lib/authToken";
import { formatZodError, resetPasswordSchema } from "@/lib/authValidation";
import {
  hashPassword,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  writeServerUsers,
} from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const payload = await verifyActionToken(parsed.data.token, "reset_password");
    if (!payload) {
      return jsonError("Password reset link is invalid or has expired.", 400);
    }

    const users = readServerUsers();
    const idx = users.findIndex(
      (u) => u.email === String(payload.email).toLowerCase() && u.role !== "admin"
    );
    if (idx === -1) {
      return jsonError("Registered account was not found.", 404);
    }

    const updated = {
      ...users[idx],
      passwordHash: hashPassword(parsed.data.newPassword),
      updatedAt: new Date().toISOString(),
    };
    const next = [...users];
    next[idx] = updated;
    writeServerUsers(next);

    return NextResponse.json({
      success: true,
      message: "Password reset successful. Please sign in with your new password.",
      user: sanitizeServerUser(updated),
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return jsonError("Unable to reset password.", 500);
  }
}
