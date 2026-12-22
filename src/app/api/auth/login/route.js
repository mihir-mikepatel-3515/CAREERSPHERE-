import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, loginSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import {
  jsonError,
  readSupabaseProfileRow,
} from "@/lib/server/authStore";

import { demoEnabled, demoAddress } from "@/lib/server/demoRegistration";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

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

    let address = email;
    if (!email.includes("@")) {
      const admin = createSupabaseAdminClient();
      const {data: profile} = await admin.from("profiles").select("id").eq("username",email).maybeSingle();
      if (!profile) return jsonError("Invalid username or password.",401);
      const {data: account} = await admin.auth.admin.getUserById(profile.id);
      address = account?.user?.email;
      if (!address) return jsonError("Invalid username or password.",401);
    } else if (demoEnabled() && role !== "admin") {
      address = demoAddress(email);
    }
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: address,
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

    const roleMismatch = mapped.role !== role;
    if (roleMismatch || (data.user.app_metadata?.demo_email && !demoEnabled())) {
      await supabase.auth.signOut({scope:"local"}).catch(() => null);
      if (roleMismatch) {
        return jsonError(
          role === "admin"
            ? "Administrator privileges are required."
            : "Please use the administrator sign-in page for this account.",
          403
        );
      }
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
