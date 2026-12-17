import { NextResponse } from "next/server";
import {
  deleteAccountSchema,
  formatZodError,
  updateAccountSchema,
} from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import {
  attachAuthCookie,
  clearAuthCookie,
  getRequestSessionUser,
  getSupabaseAdminClient,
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

    if (sessionUser.authProvider === "supabase") {
      const supabase = await createSupabaseServerClient();
      const nextEmail = parsed.data.email;
      const updatePayload = {
        data: {
          full_name: parsed.data.name ?? sessionUser.name,
          mobile:
            parsed.data.mobile !== undefined
              ? parsed.data.mobile
              : sessionUser.mobile || "",
        },
      };
      if (nextEmail && nextEmail !== sessionUser.email) {
        updatePayload.email = nextEmail;
      }

      const { data, error } = await supabase.auth.updateUser(updatePayload);
      if (error) {
        return jsonError(error.message || "Unable to update account.", 400);
      }

      const updatedUser = {
        ...sessionUser,
        name: updatePayload.data.full_name,
        mobile: updatePayload.data.mobile,
        email: data?.user?.email || sessionUser.email,
        emailVerified: Boolean(data?.user?.email_confirmed_at),
        updatedAt: new Date().toISOString(),
      };

      // Sync optional public.profiles table when installed
      await supabase
        .from("profiles")
        .update({
          full_name: updatedUser.name,
          mobile: updatedUser.mobile,
        })
        .eq("id", sessionUser.id)
        .then(() => null, () => null);

      return NextResponse.json({
        success: true,
        message:
          nextEmail && nextEmail !== sessionUser.email
            ? "Account updated. Confirm your new email address via the link sent to your inbox."
            : "Account updated successfully.",
        user: sanitizeServerUser(updatedUser),
      });
    }

    const users = readServerUsers();
    const idx = users.findIndex((u) => u.id === sessionUser.id);
    const baseRecord = idx >= 0 ? users[idx] : sessionUser;
    const nextEmail = parsed.data.email ?? baseRecord.email;
    const emailChanged = parsed.data.email && parsed.data.email !== baseRecord.email;
    const updated = {
      ...baseRecord,
      name: parsed.data.name ?? baseRecord.name,
      email: nextEmail,
      mobile: parsed.data.mobile !== undefined ? parsed.data.mobile : baseRecord.mobile || "",
      emailVerified: emailChanged ? false : Boolean(baseRecord.emailVerified),
      updatedAt: new Date().toISOString(),
    };

    if (idx >= 0) {
      const next = [...users];
      next[idx] = updated;
      writeServerUsers(next);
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
      return jsonError("Administrator accounts cannot be deleted.", 403);
    }

    const body = await request.json().catch(() => ({}));
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    let warning = "";
    if (sessionUser.authProvider === "supabase") {
      const adminClient = getSupabaseAdminClient();
      if (adminClient) {
        const { error: deleteErr } = await adminClient.auth.admin.deleteUser(sessionUser.id);
        if (deleteErr) {
          return jsonError(deleteErr.message || "Unable to delete Supabase account.", 400);
        }
      } else {
        warning = "Signed out and cleared browser data; set SUPABASE_SERVICE_ROLE_KEY on the server to delete Auth users from Supabase automatically.";
      }
      try {
        const supabase = await createSupabaseServerClient();
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut errors after user deletion
      }
    } else {
      const users = readServerUsers();
      writeServerUsers(users.filter((u) => u.id !== sessionUser.id));
    }

    const response = NextResponse.json({
      success: true,
      message: warning || "Your account has been permanently deleted.",
      warning,
    });
    return clearAuthCookie(response);
  } catch (err) {
    console.error("Delete account error:", err);
    return jsonError("Unable to delete account.", 500);
  }
}
