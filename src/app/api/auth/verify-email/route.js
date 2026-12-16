import { NextResponse } from "next/server";
import { verifyActionToken } from "@/lib/authToken";
import { formatZodError, verifyEmailSchema } from "@/lib/authValidation";
import {
  attachAuthCookie,
  findServerUserByEmail,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  writeServerUsers,
} from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const tokenPayload = await verifyActionToken(parsed.data.token, "verify_email");
    if (!tokenPayload) {
      return jsonError("Verification link is invalid or has expired.", 400);
    }

    const users = readServerUsers();
    const index = users.findIndex(
      (u) => u.email === String(tokenPayload.email).toLowerCase() && u.role !== "admin"
    );
    let user = index >= 0 ? users[index] : findServerUserByEmail(tokenPayload.email, "member");

    if (!user) {
      return jsonError("Account matching this verification link was not found.", 404);
    }

    const updated = {
      ...user,
      emailVerified: true,
      updatedAt: new Date().toISOString(),
    };

    if (index >= 0) {
      const next = [...users];
      next[index] = updated;
      writeServerUsers(next);
    }

    const response = NextResponse.json({
      success: true,
      message: "Email verified successfully.",
      user: sanitizeServerUser(updated),
    });
    await attachAuthCookie(response, updated);
    return response;
  } catch (err) {
    console.error("Verify email error:", err);
    return jsonError("Unable to verify email.", 500);
  }
}
