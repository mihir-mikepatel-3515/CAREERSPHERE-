import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

function getSafeRedirectPath(candidate) {
  if (
    typeof candidate === "string" &&
    candidate.startsWith("/") &&
    !candidate.startsWith("//")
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
  const next = getSafeRedirectPath(searchParams.get("next"));

  const supabase = await createSupabaseServerClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      if (type === "signup" || type === "email" || type === "email_change") {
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
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${origin}/reset-password`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
    return NextResponse.redirect(
      `${origin}/verify-email?error=${encodeURIComponent(error.message || "Unable to confirm authentication code.")}`
    );
  }

  return NextResponse.redirect(
    `${origin}/verify-email?error=${encodeURIComponent("Missing confirmation token.")}`
  );
}
