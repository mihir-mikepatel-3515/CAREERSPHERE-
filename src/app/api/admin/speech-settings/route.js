import { z } from "zod";
import {
  getAdminSessionUser,
  getSupabaseAdminClient,
  jsonError,
} from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import {
  DEFAULT_SPEECH_SETTINGS,
  normalizeSpeechSettings,
} from "@/lib/speech/speechSettings.mjs";

const booleanMap = z.record(z.string().min(1).max(80), z.boolean());

const schema = z
  .object({
    enabled: z.boolean(),
    modules: booleanMap.optional().default({}),
    fields: booleanMap.optional().default({}),
  })
  .strict();

export async function GET(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role !== "admin") {
    return jsonError("Administrator required.", user ? 403 : 401);
  }

  const db = getSupabaseAdminClient();
  if (!db) return jsonError("Settings unavailable.", 503);

  const { data, error } = await db
    .from("contact_settings")
    .select("speech_settings")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    return jsonError(
      "Speech-to-text settings column is unavailable. Apply the latest Supabase migration.",
      503
    );
  }

  return Response.json(
    { settings: normalizeSpeechSettings(data?.speech_settings || DEFAULT_SPEECH_SETTINGS) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PUT(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role !== "admin") {
    return jsonError("Administrator required.", user ? 403 : 401);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return jsonError("JSON required.", 415);
  }

  const limited = await enforceRateLimit(request, "speech-settings", {
    limit: 30,
    userId: user.id,
  });
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Invalid speech-to-text settings payload.", 400);
  }

  const normalized = normalizeSpeechSettings(parsed.data);
  const db = getSupabaseAdminClient();
  if (!db) return jsonError("Settings unavailable.", 503);

  const { data: existing, error: readError } = await db
    .from("contact_settings")
    .select("id")
    .eq("id", true)
    .maybeSingle();

  if (readError) {
    return jsonError(
      "Unable to access speech-to-text settings in Supabase. Apply migration 20261230124500_speech_settings.sql.",
      503
    );
  }

  const writeRes = existing
    ? await db
        .from("contact_settings")
        .update({ speech_settings: normalized })
        .eq("id", true)
    : await db.from("contact_settings").insert({
        id: true,
        site_name: "CareerSphere",
        support_email: "support@careersphere.app",
        introduction: "",
        speech_settings: normalized,
      });

  if (writeRes.error) {
    return jsonError("Unable to save speech-to-text settings.", 503);
  }

  return Response.json(
    { success: true, settings: normalized },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
