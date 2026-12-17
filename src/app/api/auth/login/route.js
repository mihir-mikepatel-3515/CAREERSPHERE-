import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, loginSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import {
  jsonError,
  readSupabaseProfileRow,
} from "@/lib/server/authStore";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "auth-login", { limit: 10, windowSeconds: 600 });
  if (rateLimited) return rateLimited;
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { email, password, role } = parsed.data;

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.user) {
      return jsonError(
        error?.message === "Email not confirmed"
          ? "Please confirm your email address before signing in."
          : role === "admin"
            ? "Invalid administrator credentials."
            : "Invalid email or password.",
        401
      );
    }

    const profileRow = await readSupabaseProfileRow(supabase, data.user.id);
    const mapped = mapSupabaseUser(data.user, profileRow);

    if (role === "admin" && data.user.app_metadata?.role !== "admin") {
      await supabase.auth.signOut().catch(() => null);
      return jsonError("Administrator privileges are required.", 403);
    }

    return NextResponse.json({
      success: true,
      user: mapped,
    });
  } catch (err) {
    console.error("Auth login error:", err);
    return jsonError("Unable to sign in right now.", 500);
  }
}
