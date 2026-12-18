import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, registerSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import { jsonError } from "@/lib/server/authStore";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "auth-register", { limit: 5, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  try {
    const parsed = registerSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { name, email, password } = parsed.data;
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${new URL(request.url).origin}/auth/confirm?flow=signup&next=/candidate/dashboard`,
      },
    });

    if (error) {
      return jsonError(error.message || "Unable to register account.", 400);
    }

    const user = mapSupabaseUser(data?.user);
    if (!user) {
      return jsonError("Unable to create user account.", 500);
    }

    const needsEmailConfirmation = !data?.session;
    return NextResponse.json(
      { success: true, user, needsEmailConfirmation },
      { status: needsEmailConfirmation ? 202 : 201 }
    );
  } catch (err) {
    console.error("Supabase registration error:", err);
    return jsonError("Unable to complete registration.", 500);
  }
}
