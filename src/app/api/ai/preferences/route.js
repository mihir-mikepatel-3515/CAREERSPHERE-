import { eligibleModel } from "@/lib/server/ai/costGuard.mjs";
import { policy } from "@/lib/server/ai/localPolicy";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig, isAvailable } from "@/lib/server/ai/providerConfig";
import {
  getRequestSessionUser,
  readSupabaseProfileRow,
} from "@/lib/server/authStore";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function GET(request) {
  const sessionUser = await getRequestSessionUser();
  const rateLimited = await enforceRateLimit(request, "ai-preferences-read", { userId: sessionUser?.id, limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  if (!sessionUser) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const profile = await readSupabaseProfileRow(supabase, sessionUser.id);
  return NextResponse.json({
    preferences: profile?.ai_preferences || { provider: "", model: "" },
  });
}

export async function PUT(request) {
  const sessionUser = await getRequestSessionUser();
  const rateLimited = await enforceRateLimit(request, "ai-preferences-write", { userId: sessionUser?.id, limit: 30, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  if (!sessionUser) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  try {
    enforceAIReadRateLimit(sessionUser.id, "preferences", 30);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status || 429 }
    );
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2000) {
      return NextResponse.json({ error: "AI preferences are too large." }, {
        status: 413,
      });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Send valid AI preferences." }, {
      status: 400,
    });
  }

  const providerId = typeof body?.provider === "string" ? body.provider.trim() : "";
  const modelId = typeof body?.model === "string" ? body.model.trim() : "";
  if (providerId && (!getProviderConfig(providerId) || !isAvailable(providerId))) {
    return NextResponse.json(
      { error: "That AI provider is not configured for this account." },
      { status: 400 }
    );
  }

  if (modelId && !providerId) {
    return NextResponse.json(
      { error: "Choose an AI provider before saving a model preference." },
      { status: 400 }
    );
  }

  if (modelId) {
    try {
      const models = await getProviderModels(providerId);
      if (!models.some(model => model.id === modelId && eligibleModel(providerId, model, policy()))) {
        return NextResponse.json(
          { error: "Choose a model currently available from that provider." },
          { status: 400 }
        );
      }
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof AIServiceError
              ? error.message
              : "Could not verify the selected model.",
        },
        { status: error instanceof AIServiceError ? error.status : 503 }
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ai_preferences: { provider: providerId, model: modelId } })
    .eq("id", sessionUser.id);
  if (error) {
    return NextResponse.json(
      { error: "Account preferences could not be saved to Supabase." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    preferences: { provider: providerId, model: modelId },
  });
}
