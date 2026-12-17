import { z } from "zod";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, passwordSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestSessionUser, jsonError, sanitizeServerUser } from "@/lib/server/authStore";

const resetSchema = z.object({
  newPassword: passwordSchema,
  confirmPassword: z.string().min(1, "Please confirm your new password."),
}).refine((data) => data.newPassword === data.confirmPassword, {
  path: ["confirmPassword"],
  message: "New password and confirm password do not match.",
});

export async function POST(request) {
  try {
    const sessionUser = await getRequestSessionUser();
    if (!sessionUser) {
      return jsonError("The password recovery session is missing or expired.", 401);
    }
    const rateLimited = await enforceRateLimit(request, "auth-reset-password", { limit: 5, windowSeconds: 3600, userId: sessionUser.id });
    if (rateLimited) return rateLimited;

    const parsed = resetSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.updateUser({
      password: parsed.data.newPassword,
    });
    if (error) {
      return jsonError(error.message || "Unable to reset password.", 400);
    }

    return Response.json({
      success: true,
      message: "Password reset successfully.",
      user: sanitizeServerUser({ ...sessionUser, ...data?.user }),
    });
  } catch (err) {
    console.error("Supabase password reset error:", err);
    return jsonError("Unable to reset password.", 500);
  }
}
