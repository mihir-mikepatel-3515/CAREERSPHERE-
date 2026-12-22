import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, registerSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import { jsonError } from "@/lib/server/authStore";

import { demoEnabled, demoRegistration, registrationState, progress } from "@/lib/server/demoRegistration";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request) {
  return demoEnabled() ? progress(registrationState(request).state) : NextResponse.json({demo:false});
}

export async function POST(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError("JSON required.",415);
  const body = await request.json().catch(() => null);
  if (process.env.DEMO_OTP_ENABLED === "true" && !demoEnabled()) return jsonError("Demo registration is disabled in this environment.",403);
  if (body?.action && !demoEnabled()) return jsonError("Demo verification unavailable.",403);
  if (demoEnabled() && !["start", "email", "mobile", "create", "resend", "cancel"].includes(body?.action)) {
    return jsonError("Choose a valid registration step.", 400);
  }
  const verification = demoEnabled() && body?.action !== "start";
  const rateLimited = verification
    ? await enforceRateLimit(request, "demo-step", { limit: 30, windowSeconds: 600 })
    : await enforceRateLimit(request, "auth-register", { limit: 5, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  try {
    if (demoEnabled()) return demoRegistration(request,body || {});
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const next = typeof body.next === "string" && body.next.startsWith("/candidate/") && !/[\\\x00-\x1f]/.test(body.next)
      ? body.next : "/candidate/dashboard";
    const { name, email, password, firstName, lastName, mobile } = parsed.data;
    const taken = await createSupabaseAdminClient().rpc("registration_taken",{candidate:email});
    if (taken.error) {
      console.error("Registration availability check failed:", {
        code: taken.error.code,
        message: taken.error.message,
      });
      return jsonError("Registration is temporarily unavailable.",503);
    }
    if (taken.data) return jsonError("This email is already registered.",409);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name, first_name: firstName, last_name: lastName, mobile },
        emailRedirectTo: `${new URL(request.url).origin}/auth/confirm?flow=signup&next=${encodeURIComponent(next)}`,
      },
    });

    if (error) {
      return jsonError("Unable to register. Check your mobile and email for duplicates.", 400);
    }

    const user = mapSupabaseUser(data?.user);
    if (!user) {
      return jsonError("Unable to create user account.", 500);
    }

    if (data.session) await supabase.auth.signOut({scope:"local"});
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
