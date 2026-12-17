import { AIServiceError } from "../aiErrors";
import {
  fetchProviderJson,
  normalizeChatMessages,
  normalizeModels,
  readChatCompletion,
} from "../providerUtils";

const NON_CHAT_MODEL = /(embed|moderation|whisper|audio|transcri|tts|realtime|ocr|image)/i;

export async function listModels(provider, apiKey) {
  const result = await fetchProviderJson(
    provider.name,
    `${provider.baseUrl}/models`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );

  return normalizeModels(
    result.data?.filter((item) => {
      if (provider.id === "openrouter") return true;
      if (NON_CHAT_MODEL.test(item.id || "")) return false;
      if (item.capabilities?.completion_chat === false) return false;
      if (Array.isArray(item.output_modalities) && !item.output_modalities.includes("text")) {
        return false;
      }
      return true;
    }),
    (item) => item.id,
    (item) => item.name || item.id
  );
}

export async function generate(provider, apiKey, {
  model,
  system,
  messages,
  maxOutputTokens,
  responseFormat,
}) {
  const result = await fetchProviderJson(
    provider.name,
    `${provider.baseUrl}/chat/completions`,
    {
      method: "POST",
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
