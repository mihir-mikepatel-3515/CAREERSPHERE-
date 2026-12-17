import { AIServiceError } from "../aiErrors";
import {
  fetchProviderJson,
  normalizeChatMessages,
  normalizeModels,
  readChatCompletion,
} from "../providerUtils";

const NAME = "OpenAI";
const BASE_URL = "https://api.openai.com/v1";
const NON_CHAT_MODEL = /(embed|moderation|dall-e|whisper|audio|transcri|tts|realtime|sora|image)/i;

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

  return normalizeModels(
    result.data?.filter(
      (item) =>
        /^(gpt-|o1(?:-|$)|o3(?:-|$)|o4(?:-|$)|chatgpt-)/i.test(item.id || "") &&
        !NON_CHAT_MODEL.test(item.id || "") &&
        (!item.shutdown_date || Date.parse(item.shutdown_date) > Date.now())
    ),
    (item) => item.id,
    (item) => item.id
  );
}

export async function generate(apiKey, {
  model,
  system,
  messages,
  maxOutputTokens,
  responseFormat,
}) {
  const result = await fetchProviderJson(NAME, `${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      model,
      messages: normalizeChatMessages(system, messages),
      max_completion_tokens: maxOutputTokens,
      ...(responseFormat === "json" ? { response_format: { type: "json_object" } } : {}),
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
