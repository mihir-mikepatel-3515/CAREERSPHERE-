import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/server/authStore";

const uuidSchema = z.string().uuid();

export async function GET(_request, { params }) {
  const { profileId } = await params;
  if (!uuidSchema.safeParse(profileId).success) return jsonError("Invalid profile ID.", 400);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const { data: owned } = await db.from("career_profiles")
    .select("id")
    .eq("id", profileId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!owned) return jsonError("Career profile not found.", 404);

  const { data: versions, error } = await db.from("profile_versions")
    .select("id,version_number,change_summary,profile_snapshot,created_at")
    .eq("profile_id", profileId)
    .order("version_number", { ascending: false })
    .limit(50);

  if (error) return jsonError("Unable to load version history.", 503);
  return NextResponse.json({ versions: versions || [] }, { headers: { "Cache-Control": "private, no-store" } });
}
