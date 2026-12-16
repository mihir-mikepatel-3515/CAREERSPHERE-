import { NextResponse } from "next/server";
import { formatZodError, loginSchema } from "@/lib/authValidation";
import {
  attachAuthCookie,
  findServerUserByEmail,
  jsonError,
  sanitizeServerUser,
  verifyPasswordHash,
} from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { email, password, role } = parsed.data;
    const user = findServerUserByEmail(email, role);

    if (!user || !verifyPasswordHash(password, user.passwordHash)) {
      return jsonError(
        role === "admin"
          ? "Invalid administrator credentials."
          : "Invalid email or password.",
        401
      );
    }

    const response = NextResponse.json({
      success: true,
      user: sanitizeServerUser(user),
    });
    await attachAuthCookie(response, user);
    return response;
  } catch (err) {
    console.error("Auth login error:", err);
    return jsonError("Unable to sign in right now.", 500);
  }
}
