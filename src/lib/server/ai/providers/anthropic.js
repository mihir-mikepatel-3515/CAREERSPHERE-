import { AIServiceError } from "../aiErrors";
import { fetchProviderJson, normalizeModels } from "../providerUtils";

const NAME = "Anthropic Claude";
const BASE_URL = "https://api.anthropic.com/v1";

function headers(apiKey) {
  return {
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
    "Content-Type": "application/json",
  };
}

export async function listModels(apiKey) {
  const result = await fetchProviderJson(
    NAME,
    `${BASE_URL}/models?limit=1000&lifecycle%5B%5D=active`,
    { headers: headers(apiKey) }
  );

  return normalizeModels(
    result.data?.filter((item) => /^claude-/i.test(item.id || "")),
    (item) => item.id,
    (item) => item.display_name || item.id
  );
}

export async function generate(apiKey, { model, system, messages, maxOutputTokens }) {
  const result = await fetchProviderJson(NAME, `${BASE_URL}/messages`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      model,
      max_tokens: maxOutputTokens,
      ...(system ? { system } : {}),
      messages,
    }),
  });
  const text = result.content
    ?.filter((part) => part.type === "text")
    .map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new AIServiceError(`${NAME} returned an empty response.`, {
      code: "empty_response",
      status: 502,
    });
  }

  return {
    text,
    usage: {
      inputTokens: Number.isFinite(result.usage?.input_tokens)
        ? result.usage.input_tokens
        : null,
      outputTokens: Number.isFinite(result.usage?.output_tokens)
        ? result.usage.output_tokens
        : null,
    },
  };
}
