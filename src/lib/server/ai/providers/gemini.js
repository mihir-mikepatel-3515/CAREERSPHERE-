import { freeTextModels } from "../costGuard.mjs";
import { AIServiceError } from "../aiErrors.js";
import { fetchProviderJson } from "../providerUtils.js";

const NAME = "Google Gemini";
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

function headers(apiKey) {
  return {
    "x-goog-api-key": apiKey,
    "Content-Type": "application/json",
  };
}

export async function listModels(apiKey) {
  const all = [];
  const signal = AbortSignal.timeout(8000);
  let pageToken = "";

  for (let page = 0; page < 20; page += 1) {
    const url = new URL(`${BASE_URL}/models`);
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const result = await fetchProviderJson(NAME, url.toString(), {
      signal,
      headers: headers(apiKey),
    });

    all.push(...(Array.isArray(result.models) ? result.models : []));
    pageToken = result.nextPageToken || "";
    if (!pageToken) break;
  }

  const seen = new Set();
  const normalized = [];
  for (const item of all) {
    const id = String(item?.name || "").replace(/^models\//, "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const methods = Array.isArray(item.supportedGenerationMethods) ? item.supportedGenerationMethods : [];
    const supportsContent = methods.includes("generateContent");
    const isSpecialized = /(embed|image|veo|aqa|tts|audio|robotics|computer-use|deprecated)/i.test(id);
    const compatible = supportsContent && !isSpecialized;
    normalized.push({
      id,
      name: item.displayName || id,
      category: /embedding/i.test(id) ? "embedding" : isSpecialized ? "specialized" : "chat",
      compatible,
      textGeneration: compatible,
      reasoning: /thinking|pro/i.test(id),
      free: freeTextModels.gemini.includes(id),
      pricing: null,
      contextWindow: Number.isFinite(item.inputTokenLimit) ? item.inputTokenLimit : null,
    });
  }
  return normalized.sort((a, b) => Number(b.compatible) - Number(a.compatible) || a.id.localeCompare(b.id));
}

export async function generate(apiKey, {
  model,
  system,
  messages,
  parts,
  maxOutputTokens,
  responseFormat,
  signal,
}) {
  const contents =
    Array.isArray(parts) && parts.length
      ? [{ role: "user", parts }]
      : messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        }));

  const result = await fetchProviderJson(
    NAME,
    `${BASE_URL}/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal,
      headers: headers(apiKey),
      body: JSON.stringify({
        ...(system
          ? { systemInstruction: { parts: [{ text: system }] } }
          : {}),
        contents,
        generationConfig: {
          maxOutputTokens,
          temperature: 0.2,
          ...(model.startsWith("gemini-3.") && model.endsWith("flash-lite") ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}),
          ...(responseFormat === "json" ? { responseMimeType: "application/json" } : {}),
        },
      }),
    }
  );
  const candidate = result.candidates?.[0];
  const text = candidate?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (
    candidate?.finishReason === "SAFETY" ||
    candidate?.finishReason === "RECITATION" ||
    result.promptFeedback?.blockReason
  ) {
    throw new AIServiceError(
      `${NAME} could not process this request because it triggered a content restriction.`,
      { code: "content_rejected", status: 400 }
    );
  }

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new AIServiceError(
      "The uploaded CV was too detailed for one pass. Try uploading a shorter excerpt or text.",
      { code: "request_too_large", status: 413 }
    );
  }

  if (!text) {
    throw new AIServiceError(`${NAME} returned an empty response.`, {
      code: "empty_response",
      status: 502,
    });
  }

  return {
    text,
    usage: {
      inputTokens: Number.isFinite(result.usageMetadata?.promptTokenCount)
        ? result.usageMetadata.promptTokenCount
        : null,
      outputTokens: Number.isFinite(result.usageMetadata?.candidatesTokenCount)
        ? result.usageMetadata.candidatesTokenCount
        : null,
    },
  };
}
