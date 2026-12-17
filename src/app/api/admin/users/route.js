import { NextResponse } from "next/server";
import { getRequestSessionUser, getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";
import { mapSupabaseUser } from "@/lib/supabase/userMapper";
import { readSupabaseProfileRow } from "@/lib/server/authStore";

export async function GET(request) {
  const sessionUser = await getRequestSessionUser(request);
  if (sessionUser?.role !== "admin") return jsonError("Administrator sign-in required.", 401);

  const adminClient = getSupabaseAdminClient();
  if (!adminClient) return jsonError("Supabase server-side secret key is not configured.", 503);

  const requestedId = new URL(request.url).searchParams.get("id");
  if (requestedId) {
    const { data, error } = await adminClient.auth.admin.getUserById(requestedId);
    if (error || !data?.user) return jsonError("Member account was not found.", 404);
    const profile = await readSupabaseProfileRow(adminClient, data.user.id);
    return NextResponse.json({ user: mapSupabaseUser(data.user, profile) });
  }

  const { data, error } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return jsonError("Unable to load Supabase users.", 503);
  return NextResponse.json({ users: (data?.users || []).map((user) => mapSupabaseUser(user)) });
}
