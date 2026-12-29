export class AIServiceError extends Error {
  constructor(message, { code = "ai_error", status = 502, retryable = false } = {}) {
    super(message);
    this.name = "AIServiceError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function providerHttpError(providerName, status) {
  if (status === 401 || status === 403) {
    return new AIServiceError(
      `${providerName} authentication failed. Check its server-side API key and account access.`,
      { code: "authentication", status: 502 }
    );
  }

  if (status === 402) {
    return new AIServiceError(
      `${providerName} reports that the account has insufficient credit or quota.`,
      { code: "billing", status: 402 }
    );
  }

  if (status === 429) {
    return new AIServiceError(
      `${providerName} is rate-limiting requests. Please wait and try again.`,
      { code: "rate_limit", status: 429, retryable: true }
    );
  }

  if (status >= 500) {
    return new AIServiceError(
      `${providerName} is temporarily unavailable. Please try again shortly.`,
      { code: "provider_unavailable", status: 503, retryable: true }
    );
  }

  if (status === 400 || status === 404) {
    return new AIServiceError(
      `${providerName} rejected the selected model or request configuration.`,
      { code: "unsupported_model", status: 400 }
    );
  }

  return new AIServiceError(
    `${providerName} could not complete the request.`,
    { code: "provider_error", status: 502 }
  );
}

export function normalizeAIError(error) {
  if (error instanceof AIServiceError) return error;

  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return new AIServiceError("The AI request timed out. Please try again.", {
      code: "timeout",
      status: 504,
      retryable: true,
    });
  }

  return new AIServiceError(
    "The AI provider could not be reached. Please try again shortly.",
    { code: "network", status: 503, retryable: true }
  );
}

// Only use the provider's message field. Never forward headers, request data or raw bodies.
export function diagnosticMessage(status, body, secrets = []) {
  const reason = {
    400: "Invalid key or request",
    401: "Invalid, expired or revoked key",
    402: "Insufficient credit",
    403: "Access, team permissions or billing restricted",
    404: "Endpoint or model unavailable",
    429: "Rate limit or quota reached",
  }[status] || "Provider error";
  const raw = body?.error?.message ?? body?.message ?? body?.error;
  let message = typeof raw === "string" ? raw : "";
  for (const secret of secrets) {
    if (secret) message = message.replaceAll(secret, "[redacted]");
  }
  message = message.replace(/Bearer\s+\S+|(?:sk-|xai-|gsk_|AIza)[\w.-]+|[\w.-]+@[\w.-]+|[\w-]{20,}|[?&]\S+/gi, "[redacted]")
    .replace(/[\r\n\t]+/g, " ").trim().slice(0, 300);
  return "HTTP " + status + " · " + reason + (message ? " — " + message : "");
}
