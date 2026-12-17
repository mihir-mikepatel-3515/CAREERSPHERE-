import { NextResponse } from "next/server";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { clearAuthCookie } from "@/lib/server/authStore";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Clear local session cookie even if Supabase signOut fails
  }
  const response = NextResponse.json({ success: true });
  return clearAuthCookie(response);
}
