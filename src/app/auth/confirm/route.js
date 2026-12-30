import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

function getSafeRedirectPath(candidate) {
  if (
    typeof candidate === "string" &&
    candidate.startsWith("/candidate/") && !/[\\\x00-\x1f]/.test(candidate) &&
    new URL(candidate, "https://local.invalid").pathname.startsWith("/candidate/")
  ) {
    return candidate;
  }
  return "/candidate/dashboard";
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const flow = searchParams.get("flow");
  let next = getSafeRedirectPath(searchParams.get("next"));
  if (tokenHash && type === "signup") {
    const redirectTo = URL.parse(searchParams.get("redirect_to") || "");
    if (redirectTo?.origin === origin && redirectTo.pathname === "/auth/confirm") {
      next = getSafeRedirectPath(redirectTo.searchParams.get("next"));
    }
  }

  const supabase = await createSupabaseServerClient();

  async function redirectAfterSignupConfirmation(email) {
    // Email confirmation establishes a Supabase session. Sign out locally so
    // the user can enter their password on the normal sign-in screen.
    await supabase.auth.signOut({ scope: "local" }).catch(() => null);
    const params = new URLSearchParams({ verified: "1", next });
    if (email) params.set("email", email);
    return NextResponse.redirect(`${origin}/verify-email?${params.toString()}`);
  }

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      if (flow === "signup" || type === "signup") {
        return redirectAfterSignupConfirmation(data?.user?.email || "");
      }
      if (type === "email" || type === "email_change") {
        const verifyTarget = next === "/candidate/dashboard"
          ? "/verify-email?verified=1"
          : next;
        return NextResponse.redirect(`${origin}${verifyTarget}`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }

    return NextResponse.redirect(
      `${origin}/verify-email?error=${encodeURIComponent(error.message || "Verification link is invalid or expired.")}`
    );
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (type === "recovery" || flow === "recovery") {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      if (flow === "signup" || type === "signup") {
        return redirectAfterSignupConfirmation(data?.user?.email || data?.session?.user?.email || "");
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
    return NextResponse.redirect(
      `${origin}/verify-email?error=${encodeURIComponent(flow === "signup" ? "Try signing in if you already confirmed your email. To request a new confirmation link, enter your email below." : "This authentication link is invalid or expired.")}`
    );
  }

  return NextResponse.redirect(
    `${origin}/verify-email?error=${encodeURIComponent("Missing confirmation token.")}`
  );
}
