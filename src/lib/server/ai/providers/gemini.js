import { AIServiceError } from "../aiErrors";
import { fetchProviderJson, normalizeModels } from "../providerUtils";

const NAME = "Google Gemini";
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

function headers(apiKey) {
  return {
    "x-goog-api-key": apiKey,
    "Content-Type": "application/json",
  };
}

export async function listModels(apiKey) {
  const models = [];
  let pageToken = "";

  for (let page = 0; page < 5; page += 1) {
    const url = new URL(`${BASE_URL}/models`);
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const result = await fetchProviderJson(NAME, url.toString(), {
      headers: headers(apiKey),
    });

    models.push(
      ...(result.models || []).filter((item) =>
        item.supportedGenerationMethods?.includes("generateContent")
      )
    );
    pageToken = result.nextPageToken || "";
    if (!pageToken) break;
  }

  return normalizeModels(
    models,
    (item) => item.name?.replace(/^models\//, ""),
    (item) => item.displayName || item.name?.replace(/^models\//, "")
  );
}

export async function generate(apiKey, {
  model,
  system,
  messages,
  parts,
  maxOutputTokens,
  responseFormat,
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
      headers: headers(apiKey),
      body: JSON.stringify({
        ...(system
          ? { systemInstruction: { parts: [{ text: system }] } }
          : {}),
        contents,
        generationConfig: {
          maxOutputTokens,
          temperature: 0.2,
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
