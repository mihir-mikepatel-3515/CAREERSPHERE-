import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestSessionUser, getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";

const idSchema = z.string().uuid();

export async function PATCH(request, { params }) {
  const sessionUser = await getRequestSessionUser(request);
  if (sessionUser?.role !== "admin") return jsonError("Administrator sign-in required.", 401);

  const { userId } = await params;
  if (!idSchema.safeParse(userId).success) return jsonError("Invalid member ID.", 400);

  const body = await request.json().catch(() => null);
  if (body?.emailVerified !== true) {
    return jsonError("The admin action only supports confirming a member's email.", 400);
  }

  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return jsonError("Supabase server-side secret key is not configured.", 503);

  const { data, error } = await adminClient.auth.admin.updateUserById(userId, {
    email_confirm: body.emailVerified,
  });
  if (error || !data?.user) {
    return jsonError(error?.message || "Unable to update the member's email status.", 400);
  }

  return NextResponse.json({
    success: true,
    user: {
      id: data.user.id,
      email: data.user.email,
      emailVerified: Boolean(data.user.email_confirmed_at),
    },
  });
}
