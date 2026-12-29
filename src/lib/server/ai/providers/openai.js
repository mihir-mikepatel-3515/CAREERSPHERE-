import { AIServiceError } from "../aiErrors.js";
import {
  fetchProviderJson,
  normalizeChatMessages,
  readChatCompletion,
} from "../providerUtils.js";

const NAME = "OpenAI";
const BASE_URL = "https://api.openai.com/v1";
const NON_CHAT_MODEL = /(embed|moderation|dall-e|whisper|audio|transcri|tts|realtime|sora|image|babbage|davinci)/i;
const REASONING_MODEL = /^(o1(?:-|$)|o3(?:-|$)|o4(?:-|$)|gpt-5)/i;

function headers(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

export async function listModels(apiKey) {
  const result = await fetchProviderJson(NAME, `${BASE_URL}/models`, {
    headers: headers(apiKey),
  });

  const rows = Array.isArray(result.data) ? result.data : [];
  const seen = new Set();
  const normalized = [];
  for (const item of rows) {
    const id = String(item?.id || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const active = !item.shutdown_date || Date.parse(item.shutdown_date) > Date.now();
    const isChatFamily = /^(gpt-|o1(?:-|$)|o3(?:-|$)|o4(?:-|$)|chatgpt-)/i.test(id);
    const compatible = active && isChatFamily && !NON_CHAT_MODEL.test(id);
    const reasoning = REASONING_MODEL.test(id);
    normalized.push({
      id,
      name: id,
      category: /embed/i.test(id)
        ? "embedding"
        : /whisper|tts|audio|transcri/i.test(id)
          ? "audio"
          : /dall-e|image|sora/i.test(id)
            ? "media"
            : reasoning
              ? "reasoning"
              : "chat",
      compatible,
      textGeneration: compatible,
      reasoning,
      free: false,
      pricing: null,
      contextWindow: null,
    });
  }
  return normalized.sort((a, b) => Number(b.compatible) - Number(a.compatible) || a.id.localeCompare(b.id));
}

export async function generate(apiKey, {
  model,
  system,
  messages,
  maxOutputTokens,
  responseFormat,
}) {
  const isReasoning = REASONING_MODEL.test(String(model || ""));
  const result = await fetchProviderJson(NAME, `${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      model,
      messages: normalizeChatMessages(system, messages),
      max_completion_tokens: maxOutputTokens,
      ...(!isReasoning && responseFormat === "json" ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  const completion = readChatCompletion(result);

  if (!completion) {
    throw new AIServiceError(`${NAME} returned an empty response.`, {
      code: "empty_response",
      status: 502,
    });
  }

  return completion;
}
