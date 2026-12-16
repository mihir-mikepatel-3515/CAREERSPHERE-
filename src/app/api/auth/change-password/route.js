import { NextResponse } from "next/server";
import { changePasswordSchema, formatZodError } from "@/lib/authValidation";
import {
  getRequestSessionUser,
  hashPassword,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  verifyPasswordHash,
  writeServerUsers,
} from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const sessionUser = await getRequestSessionUser(request);
    if (!sessionUser) {
      return jsonError("Please sign in first.", 401);
    }

    const body = await request.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const users = readServerUsers();
    const idx = users.findIndex((u) => u.id === sessionUser.id);
    if (idx === -1) {
      return jsonError("Account record could not be found.", 404);
    }

    const record = users[idx];
    if (!verifyPasswordHash(parsed.data.currentPassword, record.passwordHash)) {
      return jsonError("Current password is incorrect.", 400);
    }

    const updated = {
      ...record,
      passwordHash: hashPassword(parsed.data.newPassword),
      updatedAt: new Date().toISOString(),
    };
    const next = [...users];
    next[idx] = updated;
    writeServerUsers(next);

    return NextResponse.json({
      success: true,
      message: "Password updated successfully.",
      user: sanitizeServerUser(updated),
    });
  } catch (err) {
    console.error("Change password error:", err);
    return jsonError("Unable to change password.", 500);
  }
}
