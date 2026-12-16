import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, formatZodError } from "@/lib/authValidation";
import {
  attachAuthCookie,
  findServerUserByEmail,
  hashPassword,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  writeServerUsers,
} from "@/lib/server/authStore";

const syncSchema = z.object({
  id: z.string().trim().min(2),
  name: z.string().trim().min(1).max(80),
  email: emailSchema,
  password: z.string().optional(),
  mobile: z.string().optional(),
  plan: z.enum(["free", "pro"]).optional(),
  emailVerified: z.boolean().optional(),
});

/**
 * Seamlessly upgrades an existing pre-Phase-1 localStorage browser session
 * or bridges client account data into the signed HttpOnly cookie store.
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { id, name, email, password, mobile, plan, emailVerified } = parsed.data;
    const users = readServerUsers();
    let existing = findServerUserByEmail(email, "member");

    if (!existing) {
      const now = new Date().toISOString();
      existing = {
        id,
        name,
        email,
        mobile: mobile || "",
        role: "member",
        plan: plan === "pro" ? "pro" : "free",
        emailVerified: Boolean(emailVerified),
        passwordHash: hashPassword(password || `LegacySync-${id}`),
        createdAt: now,
        updatedAt: now,
      };
      writeServerUsers([...users, existing]);
    }

    const response = NextResponse.json({
      success: true,
      user: sanitizeServerUser(existing),
    });
    await attachAuthCookie(response, existing);
    return response;
  } catch (err) {
    console.error("Auth session sync error:", err);
    return jsonError("Unable to sync account session.", 500);
  }
}
