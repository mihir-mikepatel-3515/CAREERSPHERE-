import { NextResponse } from "next/server";
import { signActionToken } from "@/lib/authToken";
import { formatZodError, registerSchema } from "@/lib/authValidation";
import {
  attachAuthCookie,
  findServerUserByEmail,
  hashPassword,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  writeServerUsers,
} from "@/lib/server/authStore";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { name, email, password } = parsed.data;
    const duplicate = findServerUserByEmail(email, "member");
    if (duplicate) {
      return jsonError(
        "An account with this email already exists. Please sign in.",
        409
      );
    }

    const now = new Date().toISOString();
    const newUser = {
      id: `USR-${Date.now()}`,
      name,
      email,
      mobile: "",
      role: "member",
      plan: "free",
      emailVerified: false,
      passwordHash: hashPassword(password),
      createdAt: now,
      updatedAt: now,
    };

    const users = readServerUsers();
    writeServerUsers([...users, newUser]);

    const verifyToken = await signActionToken({
      purpose: "verify_email",
      userId: newUser.id,
      email: newUser.email,
      ttlSeconds: 60 * 60 * 24,
    });

    const response = NextResponse.json(
      {
        success: true,
        user: sanitizeServerUser(newUser),
        verificationToken: verifyToken,
        verificationPath: `/verify-email?token=${encodeURIComponent(verifyToken)}`,
      },
      { status: 201 }
    );
    await attachAuthCookie(response, newUser);
    return response;
  } catch (err) {
    console.error("Auth register error:", err);
    return jsonError("Unable to complete registration.", 500);
  }
}
