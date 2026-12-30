import { NextResponse } from "next/server";
import { createClient as createStatelessSupabaseClient } from "@supabase/supabase-js";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { formatZodError, loginSchema } from "@/lib/authValidation";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import {
  getSupabaseAdminClient,
  jsonError,
  readSupabaseProfileRow,
  sanitizeServerUser,
} from "@/lib/server/authStore";
import { demoEnabled, demoMisconfigured, demoAddress } from "@/lib/server/demoRegistration";
import { setAdminSessionCookie, signAdminSessionToken } from "@/lib/server/adminSession";
import { computeProfileCompletion } from "@/lib/profileProgress.mjs";

export async function POST(request) {
  if (demoMisconfigured()) {
    return jsonError("Insecure demo authentication mode is not permitted in this environment.", 403);
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { email, password, role } = parsed.data;
  const scope = role === "admin" ? "admin-login" : "auth-login";
  const rateLimited = await enforceRateLimit(request, scope, { limit: 10, windowSeconds: 600 });
  if (rateLimited) return rateLimited;

  try {
    let address = email;
    const adminClient = getSupabaseAdminClient();
    if (!email.includes("@")) {
      if (!adminClient) return jsonError("Authentication service unavailable.", 503);
      const { data: profile } = await adminClient.from("profiles").select("id").eq("username", email).maybeSingle();
      if (!profile) return jsonError("Invalid username or password.", 401);
      const { data: account } = await adminClient.auth.admin.getUserById(profile.id);
      address = account?.user?.email;
      if (!address) return jsonError("Invalid username or password.", 401);
    } else if (demoEnabled() && role !== "admin") {
      address = demoAddress(email);
    }

    if (role === "admin") {
      const publicConfig = getSupabasePublicConfig();
      if (!publicConfig || !adminClient) {
        return jsonError("Administrator sign-in is temporarily unavailable. Please try again shortly.", 503);
      }
      const stateless = createStatelessSupabaseClient(publicConfig.url, publicConfig.key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await stateless.auth.signInWithPassword({
        email: address,
        password,
      });
      if (error?.status === 429) return jsonError("Too many attempts. Please try again shortly.", 429);
      if (error && (!error.status || error.status >= 500)) {
        console.error("Administrator authentication unavailable", { status: error.status });
        return jsonError("Administrator sign-in is temporarily unavailable. Please try again shortly.", 503);
      }
      if (error || !data?.user) {
        return jsonError("Invalid administrator credentials.", 401);
      }
      const profileRow = await readSupabaseProfileRow(adminClient, data.user.id);
      const mapped = mapSupabaseUser(data.user, profileRow);
      if (!mapped || mapped.role !== "admin") {
        return jsonError("Administrator privileges are required.", 403);
      }
      const token = await signAdminSessionToken({ userId: mapped.id, email: mapped.email });
      const response = NextResponse.json({
        success: true,
        user: sanitizeServerUser(mapped),
      });
      return setAdminSessionCookie(response, token);
    }

    // Normal member login: isolated Supabase SSR session cookie (never touches cs_admin_session)
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: address,
      password,
    });

    if (error || !data?.user) {
      if (/banned/i.test(error?.message || "")) {
        return jsonError("This account has been suspended. Please contact support.", 403);
      }
      return jsonError(
        error?.message === "Email not confirmed"
          ? "Please confirm your email address before signing in."
          : "Invalid email or password.",
        401
      );
    }

    const profileRow = await readSupabaseProfileRow(supabase, data.user.id);
    const mapped = mapSupabaseUser(data.user, profileRow);

    if (mapped.role === "admin" || (data.user.app_metadata?.demo_email && !demoEnabled())) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => null);
      return jsonError(
        mapped.role === "admin"
          ? "Please use the Administrator portal to sign in."
          : "Demo accounts cannot sign in in this environment.",
        403
      );
    }

    // Store only the first successful sign-in and whether a later sign-in occurred.
    const marker = { user_id: data.user.id, data_key: "member-login-state" };
    const { data: prior, error: readError } = await supabase.from("user_data")
      .select("data").match(marker).maybeSingle();
    if (!readError && !prior?.data?.returning) {
      const { error: markerError } = await supabase.from("user_data").upsert({
        ...marker, data: { returning: Boolean(prior) },
      }, { onConflict: "user_id,data_key" });
      if (markerError) console.warn("Could not record member sign-in.");
    }
    const { data: profileEntry } = await supabase
      .from("user_data")
      .select("data")
      .eq("user_id", data.user.id)
      .eq("data_key", `careersphere-profile-${data.user.id}`)
      .maybeSingle();
    const profileCompletion = computeProfileCompletion(profileEntry?.data).percentage;

    return NextResponse.json({
      success: true,
      user: sanitizeServerUser(mapped),
      profileCompletion,
    });
  } catch {
    console.error("Sign-in failed unexpectedly", { scope });
    return jsonError("Unable to sign in right now.", 500);
  }
}
