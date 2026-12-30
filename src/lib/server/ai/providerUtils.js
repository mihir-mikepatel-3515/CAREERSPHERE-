import { retrySeconds } from "../../aiRetry.mjs";
import { AIServiceError, providerHttpError, diagnosticMessage } from "./aiErrors.js";

export async function fetchProviderJson(providerName, url, options) {
  let response;

  try {
    response = await fetch(url, {
      ...options,
      cache: "no-store",
      redirect: "error",
      signal: options.signal || AbortSignal.timeout(options.method === "POST" ? 20000 : 6500),
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw error;
    }

    throw new AIServiceError(`${providerName} could not be reached.`, {
      code: "network",
      status: 503,
      retryable: true,
    });
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const exhausted = response.status===429 && /insufficient_quota|quota_exhausted|perday|daily (limit|quota)|billing hard limit|limit: 0\b/i.test(JSON.stringify(result));
    const error = providerHttpError(providerName, exhausted ? 402 : response.status);
    const delay = Array.isArray(result?.error?.details) && result.error.details.find(d=>d?.retryDelay)?.retryDelay;
    error.retryAfter = retrySeconds(response.headers.get("retry-after") || delay);
    error.providerStatus = response.status;
    const credentials = Object.values(options.headers || {}).map(v => String(v).replace(/^Bearer /i, ""));
    error.diagnostic = diagnosticMessage(response.status, result, credentials);
    throw error;
  }
  if (!result || typeof result !== "object") {
    throw new AIServiceError(
      `${providerName} returned an unreadable response.`,
      { code: "malformed_response", status: 502 }
    );
  }

  return result;
}

export function normalizeModels(entries, getId, getName = getId) {
  if (!Array.isArray(entries)) return [];

  const seen = new Set();
  return entries
    .map((entry) => {
      const id = getId(entry);
      if (typeof id !== "string" || !id.trim() || seen.has(id)) return null;
      seen.add(id);
      const name = getName(entry);
      return {
        id,
        name: typeof name === "string" && name.trim() ? name : id,
      };
    })
    .filter(Boolean);
}

export function normalizeChatMessages(system, messages) {
  return [
    ...(system ? [{ role: "system", content: system }] : []),
    ...messages.map(({ role, content }) => ({ role, content })),
  ];
}

export function readChatCompletion(result) {
  const text = result?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) return null;

  const usage = result?.usage;
  return {
    text: text.trim(),
    usage: {
      inputTokens: Number.isFinite(usage?.prompt_tokens)
        ? usage.prompt_tokens
        : null,
      outputTokens: Number.isFinite(usage?.completion_tokens)
        ? usage.completion_tokens
        : null,
    },
  };
}
