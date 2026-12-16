import { NextResponse } from "next/server";
import {
  deleteAccountSchema,
  formatZodError,
  updateAccountSchema,
} from "@/lib/authValidation";
import {
  attachAuthCookie,
  clearAuthCookie,
  getRequestSessionUser,
  jsonError,
  readServerUsers,
  sanitizeServerUser,
  writeServerUsers,
} from "@/lib/server/authStore";

export async function PATCH(request) {
  try {
    const sessionUser = await getRequestSessionUser(request);
    if (!sessionUser) {
      return jsonError("Please sign in first.", 401);
    }

    const body = await request.json().catch(() => null);
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const users = readServerUsers();
    const idx = users.findIndex((u) => u.id === sessionUser.id);
    const baseRecord = idx >= 0 ? users[idx] : sessionUser;

    const nextEmail = parsed.data.email ?? baseRecord.email;
    const duplicate = users.find(
      (u) => u.id !== baseRecord.id && u.email === nextEmail && u.role !== "admin"
    );
    if (duplicate) {
      return jsonError("Another account already uses this email address.", 409);
    }

    const emailChanged = parsed.data.email && parsed.data.email !== baseRecord.email;
    const updated = {
      ...baseRecord,
      name: parsed.data.name ?? baseRecord.name,
      email: nextEmail,
      mobile: parsed.data.mobile !== undefined ? parsed.data.mobile : baseRecord.mobile || "",
      plan: parsed.data.plan ?? baseRecord.plan ?? "free",
      emailVerified: emailChanged ? false : Boolean(baseRecord.emailVerified),
      updatedAt: new Date().toISOString(),
    };

    if (idx >= 0) {
      const next = [...users];
      next[idx] = updated;
      writeServerUsers(next);
    } else {
      writeServerUsers([...users, updated]);
    }

    const response = NextResponse.json({
      success: true,
      message: "Account updated successfully.",
      user: sanitizeServerUser(updated),
    });
    await attachAuthCookie(response, updated);
    return response;
  } catch (err) {
    console.error("Update account error:", err);
    return jsonError("Unable to update account.", 500);
  }
}

export async function DELETE(request) {
  try {
    const sessionUser = await getRequestSessionUser(request);
    if (!sessionUser) {
      return jsonError("Please sign in first.", 401);
    }

    if (sessionUser.role === "admin") {
      return jsonError("Default administrator accounts cannot be deleted.", 403);
    }

    const body = await request.json().catch(() => ({}));
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const users = readServerUsers();
    writeServerUsers(users.filter((u) => u.id !== sessionUser.id));

    const response = NextResponse.json({
      success: true,
      message: "Your account has been permanently deleted.",
    });
    return clearAuthCookie(response);
  } catch (err) {
    console.error("Delete account error:", err);
    return jsonError("Unable to delete account.", 500);
  }
}
