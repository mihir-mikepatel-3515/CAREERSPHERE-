import { AIServiceError } from "../aiErrors.js";
import { fetchProviderJson } from "../providerUtils.js";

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
  const all = [];
  let afterId = "";
  for (let page = 0; page < 10; page += 1) {
    const url = new URL(`${BASE_URL}/models`);
    url.searchParams.set("limit", "100");
    if (afterId) url.searchParams.set("after_id", afterId);
    const result = await fetchProviderJson(NAME, url.toString(), { headers: headers(apiKey) });
    const rows = Array.isArray(result.data) ? result.data : [];
    all.push(...rows);
    if (!result.has_more || !result.last_id || rows.length === 0) break;
    afterId = result.last_id;
  }

  const seen = new Set();
  const normalized = [];
  for (const item of all) {
    const id = String(item?.id || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const compatible = /^claude-/i.test(id);
    normalized.push({
      id,
      name: item.display_name || id,
      category: "chat",
      compatible,
      textGeneration: compatible,
      reasoning: /sonnet|opus/i.test(id),
      free: false,
      pricing: null,
      contextWindow: null,
    });
  }
  return normalized;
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
