import { AIServiceError, normalizeAIError } from "./aiErrors";
import {
  AI_PROVIDERS,
  getConfiguredModelId,
  getDefaultProviderId,
  getProviderApiKey,
} from "./providerConfig";
import { getProviderModels, resolveProviderModel } from "./modelRegistry";
import { generateWithProvider } from "./providerRegistry";
import { enforceAIRateLimit, validateAIRequest } from "./requestValidator";
import { recordAIUsage } from "./usageTracker";
import { readSupabaseProfileRow } from "../authStore";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_OUTPUT_TOKENS = 8192;

async function runProvider(provider, model, request) {
  const startedAt = Date.now();

  try {
    const response = await generateWithProvider(provider, {
      ...request,
      model,
      maxOutputTokens: Math.min(
        Math.max(Number(request.maxOutputTokens) || 1200, 1),
        MAX_OUTPUT_TOKENS
      ),
    });

    recordAIUsage({
      userId: request.userId,
      provider,
      model,
      feature: request.feature,
      status: "success",
      inputTokens: response.usage?.inputTokens,
      outputTokens: response.usage?.outputTokens,
      durationMs: Date.now() - startedAt,
    });

    return { ...response, provider, model, fallbackUsed: false };
  } catch (error) {
    const normalized = normalizeAIError(error);
    recordAIUsage({
      userId: request.userId,
      provider,
      model,
      feature: request.feature,
      status: "error",
      errorCategory: normalized.code,
      durationMs: Date.now() - startedAt,
    });
    throw normalized;
  }
}

function recordRequestFailure(request, provider, model, error) {
  const normalized = normalizeAIError(error);
  recordAIUsage({
    userId: request.userId,
    provider: provider || "automatic",
    model: model || "unresolved",
    feature: request.feature,
    status: "error",
    errorCategory: normalized.code,
  });
  return normalized;
}

export async function generateAI(request) {
  enforceAIRateLimit(request.userId);
  validateAIRequest(request);

  const supabase = await createSupabaseServerClient();
  const profile = await readSupabaseProfileRow(supabase, request.userId);
  const savedPreference = profile?.ai_preferences;
  const provider = String(
    request.provider ||
      savedPreference?.provider ||
      getDefaultProviderId(request.feature)
  )
    .trim()
    .toLowerCase();
  if (!provider) {
    const error = new AIServiceError(
      "No AI providers are configured. Ask an administrator to configure a server-side provider API key.",
      { code: "not_configured", status: 503 }
    );
    throw recordRequestFailure(request, "", "", error);
  }

  if (
    Array.isArray(request.parts) &&
    request.parts.some((part) => part.inlineData) &&
    provider !== "gemini"
  ) {
    const error = new AIServiceError(
      "PDF extraction currently requires Google Gemini. Select Gemini or upload a DOCX file instead.",
      { code: "unsupported_input", status: 400 }
    );
    throw recordRequestFailure(request, provider, request.model, error);
  }

  let model;
  try {
    model = await resolveProviderModel(
      provider,
      request.model ||
        (savedPreference?.provider === provider ? savedPreference.model : ""),
      request.feature
    );
  } catch (error) {
    throw recordRequestFailure(request, provider, request.model, error);
  }
  try {
    return await runProvider(provider, model, request);
  } catch (error) {
    const fallbackEnabled =
      String(process.env.AI_ENABLE_FALLBACK || "").toLowerCase() === "true";
    const containsProviderSpecificMedia =
      Array.isArray(request.parts) && request.parts.some((part) => part.inlineData);
    if (!fallbackEnabled || !error.retryable || containsProviderSpecificMedia) {
      throw error;
    }

    const fallbackProviders = AI_PROVIDERS.filter(
      (item) => item.id !== provider && getProviderApiKey(item.id)
    );

    for (const fallback of fallbackProviders) {
      try {
        const models = await getProviderModels(fallback.id);
        const fallbackModel =
          getConfiguredModelId(fallback.id) &&
          models.some((item) => item.id === getConfiguredModelId(fallback.id))
            ? getConfiguredModelId(fallback.id)
            : models[0]?.id;
        if (!fallbackModel) continue;

        const response = await runProvider(fallback.id, fallbackModel, request);
        return { ...response, fallbackUsed: true };
      } catch (fallbackError) {
        const normalized = normalizeAIError(fallbackError);
        if (
          ["content_rejected", "invalid_request", "unsupported_input"].includes(
            normalized.code
          )
        ) throw normalized;
      }
    }

    throw error;
  }
}
