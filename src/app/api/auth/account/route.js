import { NextResponse } from "next/server";
import {
  deleteAccountSchema,
  formatZodError,
  updateAccountSchema,
} from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import {
  clearAuthCookie,
  getRequestSessionUser,
  getSupabaseAdminClient,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";
import { removeUserResumeFiles } from "@/lib/server/storage-cleanup.mjs";

export async function PATCH(request) {
  try {
    const sessionUser = await getRequestSessionUser();
    if (!sessionUser) {
      return jsonError("Please sign in first.", 401);
    }

    const body = await request.json().catch(() => null);
    if (body && Object.hasOwn(body,"role")) return jsonError("Role changes are not allowed.",403);
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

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

    const {error: profileError} = await supabase
      .from("profiles")
      .update({ full_name: updatedUser.name, mobile: updatedUser.mobile })
      .eq("id", sessionUser.id);
    if (profileError) return jsonError("Unable to save profile. Check your mobile number.",409);

    return NextResponse.json({
      success: true,
      message:
        nextEmail && nextEmail !== sessionUser.email
          ? "Account updated. Confirm your new email address via the link sent to your inbox."
          : "Account updated successfully.",
      user: sanitizeServerUser(updatedUser),
    });
  } catch (err) {
    console.error("Update account error:", err);
    return jsonError("Unable to update account.", 500);
  }
}

export async function DELETE(request) {
  try {
    const sessionUser = await getRequestSessionUser();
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

    const adminClient = getSupabaseAdminClient();
    if (!adminClient) {
      return jsonError("Supabase server-side secret key is not configured.", 503);
    }
    try {
      await removeUserResumeFiles(adminClient.storage.from("candidate-resumes"), sessionUser.id);
    } catch {
      return jsonError("Unable to remove stored resumes. Account deletion was not completed.", 503);
    }
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(sessionUser.id);
    if (deleteErr) {
      return jsonError(deleteErr.message || "Unable to delete Supabase account.", 400);
    }
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut().catch(() => null);

    const response = NextResponse.json({
      success: true,
      message: "Your Supabase account has been permanently deleted.",
    });
    return clearAuthCookie(response);
  } catch (err) {
    console.error("Delete account error:", err);
    return jsonError("Unable to delete account.", 500);
  }
}
