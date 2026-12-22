import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { clearAuthCookie } from "@/lib/server/authStore";
import { clearAdminSessionCookie } from "@/lib/server/adminSession";

export async function POST(request) {
  const scope = new URL(request.url).searchParams.get("scope");
  const response = NextResponse.json({ success: true });

  if (scope === "admin") {
    return clearAdminSessionCookie(response);
  }

  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Clear local session cookie even if Supabase signOut fails
  }
  return clearAuthCookie(response);
}
