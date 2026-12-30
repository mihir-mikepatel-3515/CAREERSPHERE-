import { freeTextModels } from "../costGuard.mjs";
import { AIServiceError } from "../aiErrors.js";
import {
  fetchProviderJson,
  normalizeChatMessages,
  readChatCompletion,
} from "../providerUtils.js";

const NON_CHAT_MODEL = /(embed|moderation|whisper|audio|transcri|tts|realtime|ocr|image|imagine)/i;

function isOpenRouterFree(item) {
  const id = String(item?.id || "");
  if (Object.values(item.pricing || {}).some(price => Number(price) > 0)) return false;
  if (id.endsWith(":free") || id === "openrouter/free") return true;
  if (item?.pricing && item.pricing.prompt !== undefined && item.pricing.completion !== undefined) {
    return String(item.pricing.prompt) === "0" && String(item.pricing.completion) === "0";
  }
  return null;
}

export async function listModels(provider, apiKey) {
  const result = await fetchProviderJson(
    provider.name,
    `${provider.baseUrl}/models`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );

  const rows = Array.isArray(result.data) ? result.data : [];
  const seen = new Set();
  const normalized = [];
  for (const item of rows) {
    const id = String(item?.id || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const nonText =
      NON_CHAT_MODEL.test(id) || item.active === false || /guard|orpheus|toolcall|rerank/i.test(id) ||
      (Array.isArray(item.architecture?.output_modalities) && !item.architecture.output_modalities.includes("text")) ||
      item.capabilities?.completion_chat === false ||
      (Array.isArray(item.output_modalities) && !item.output_modalities.includes("text"));
    const compatible = !nonText;

    const free =
      provider.id === "openrouter"
        ? isOpenRouterFree(item)
        : provider.id === "groq"
          ? freeTextModels.groq.includes(id)
          : false;

    const pricing =
      provider.id === "openrouter" && item.pricing
        ? {
            prompt: item.pricing.prompt ?? null,
            completion: item.pricing.completion ?? null,
          }
        : null;

    normalized.push({
      id,
      name: item.name || id,
      category: /embed/i.test(id)
        ? "embedding"
        : /whisper|audio|transcri|tts/i.test(id)
          ? "audio"
          : /image|imagine/i.test(id)
            ? "media"
            : /reason/i.test(id)
              ? "reasoning"
              : "chat",
      compatible,
      textGeneration: compatible,
      reasoning: /reason|r1|grok-3-mini|grok-4/i.test(id),
      free,
      pricing,
      contextWindow: Number.isFinite(item.context_length) ? item.context_length : null,
    });
  }

  return normalized.sort((a, b) => Number(b.compatible) - Number(a.compatible) || a.id.localeCompare(b.id));
}

export async function generate(provider, apiKey, {
  model,
  system,
  messages,
  maxOutputTokens,
  responseFormat,
  signal,
}) {
  const result = await fetchProviderJson(
    provider.name,
    `${provider.baseUrl}/chat/completions`,
    {
      method: "POST",
      signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(provider.id === "openrouter"
          ? {
              "HTTP-Referer":
                process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
              "X-Title": "CareerSphere",
            }
          : {}),
      },
      body: JSON.stringify({
        model,
        messages: normalizeChatMessages(system, messages),
        max_tokens: maxOutputTokens,
        ...(provider.id === "openrouter" && maxOutputTokens <= 20 ? { reasoning: { enabled: false } } : {}),
        ...(provider.id === "groq" && model.startsWith("openai/gpt-oss-") ? { reasoning_effort: "low" } : {}),
        ...(responseFormat === "json" ? { response_format: { type: "json_object" } } : {}),
      }),
    }
  );
  const completion = readChatCompletion(result);

  if (!completion) {
    throw new AIServiceError(`${provider.name} returned an empty response.`, {
      code: "empty_response",
      status: 502,
    });
  }

  return completion;
}
