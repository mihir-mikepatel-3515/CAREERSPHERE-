import { connection } from "next/server";
import { getSupabaseAdminClient } from "@/lib/server/authStore";
import {
  DEFAULT_SPEECH_SETTINGS,
  normalizeSpeechSettings,
} from "@/lib/speech/speechSettings.mjs";

export async function GET() {
  await connection();
  const db = getSupabaseAdminClient();
  if (!db) {
    return Response.json(
      { settings: DEFAULT_SPEECH_SETTINGS },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await db
    .from("contact_settings")
    .select("speech_settings")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    // Gracefully return defaults if migration hasn't been applied yet or DB is temporarily unreachable.
    return Response.json(
      { settings: DEFAULT_SPEECH_SETTINGS, degraded: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return Response.json(
    { settings: normalizeSpeechSettings(data?.speech_settings) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
