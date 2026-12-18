import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { emailSchema, formatZodError } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "auth-resend-verification", { limit: 5, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  try {
    const body = await request.json().catch(() => null);
    const parsedEmail = emailSchema.safeParse(body?.email);
    if (!parsedEmail.success) {
      return jsonError(formatZodError(parsedEmail.error), 400);
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: parsedEmail.data,
      options: {
        emailRedirectTo: `${new URL(request.url).origin}/auth/confirm?flow=signup&next=/candidate/dashboard`,
      },
    });
    if (error) {
      return jsonError(error.message || "Unable to resend confirmation email.", 400);
    }

    return NextResponse.json({
      success: true,
      message: "If the account needs confirmation, a new email has been sent.",
    });
  } catch (err) {
    console.error("Supabase verification resend error:", err);
    return jsonError("Unable to resend confirmation email.", 500);
  }
}
