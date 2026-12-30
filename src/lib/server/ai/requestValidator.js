import { AIServiceError } from "./aiErrors";

export const AI_FEATURES = new Set([
  "profile-extract",
  "resume-assist",
  "cover-letter",
  "ats",
  "job-match",
  "portfolio",
  "general",
]);

const WINDOW_MS = 60_000;

function getRateStore() {
  if (!globalThis.__careerSphereAIRateStore) {
    globalThis.__careerSphereAIRateStore = new Map();
  }
  return globalThis.__careerSphereAIRateStore;
}

export function enforceAIReadRateLimit(userId, scope, limit = 30) {
  if (!userId) {
    throw new AIServiceError("Please sign in to use AI settings.", {
      code: "unauthenticated",
      status: 401,
    });
  }

  if (!globalThis.__careerSphereAIReadRateStore) {
    globalThis.__careerSphereAIReadRateStore = new Map();
  }

  const store = globalThis.__careerSphereAIReadRateStore;
  const key = `${userId}:${scope}`;
  const now = Date.now();
  const recent = (store.get(key) || []).filter(
    (timestamp) => now - timestamp < WINDOW_MS
  );
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 30;

  if (recent.length >= safeLimit) {
    throw new AIServiceError(
      "Too many AI settings requests. Please wait and try again.",
      { code: "rate_limit", status: 429 }
    );
  }

  recent.push(now);
  store.set(key, recent);
  if (store.size > 4096) {
    for (const [storedKey, timestamps] of store) {
      if (!timestamps.some((timestamp) => now - timestamp < WINDOW_MS)) {
        store.delete(storedKey);
      }
    }
  }
}

export function enforceAIRateLimit(userId) {
  if (!userId) {
    throw new AIServiceError("Please sign in to use AI features.", {
      code: "unauthenticated",
      status: 401,
    });
  }

  const store = getRateStore();
  const now = Date.now();
  const configuredLimit = Number(process.env.AI_REQUESTS_PER_MINUTE || 8);
  const limit =
    Number.isInteger(configuredLimit) && configuredLimit > 0
      ? Math.min(configuredLimit, 60)
      : 8;
  const recent = (store.get(userId) || []).filter(
    (timestamp) => now - timestamp < WINDOW_MS
  );

  if (recent.length >= limit) {
    const error = new AIServiceError("CareerSphere's per-minute AI request limit was reached.", {code:"rate_limit",status:429});
    error.retryAfter = Math.max(1, Math.ceil((recent[0]+WINDOW_MS-now)/1000));
    throw error;
  }

  recent.push(now);
  store.set(userId, recent);
  if (store.size > 4096) {
    for (const [storedUserId, timestamps] of store) {
      if (!timestamps.some((timestamp) => now - timestamp < WINDOW_MS)) {
        store.delete(storedUserId);
      }
    }
  }
}

export function validateAIRequest({ feature, system, messages, parts }) {
  if (!AI_FEATURES.has(feature)) {
    throw new AIServiceError("Choose a supported AI feature.", {
      code: "invalid_feature",
      status: 400,
    });
  }

  if (typeof system !== "string" || system.length > 12000) {
    throw new AIServiceError("The AI instructions are invalid or too long.", {
      code: "invalid_request",
      status: 400,
    });
  }

  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 20) {
    throw new AIServiceError("Provide one or more valid AI messages.", {
      code: "invalid_request",
      status: 400,
    });
  }

  let totalLength = system.length;
  for (const message of messages) {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string" ||
      !message.content.trim()
    ) {
      throw new AIServiceError("The AI messages are invalid.", {
        code: "invalid_request",
        status: 400,
      });
    }
    totalLength += message.content.length;
  }

  if (totalLength > 250_000) {
    throw new AIServiceError("The AI request is too large to process.", {
      code: "request_too_large",
      status: 413,
    });
  }

  if (
    parts !== undefined &&
    (!Array.isArray(parts) ||
      parts.some(
        (part) =>
          !part ||
          (typeof part.text !== "string" &&
            (!part.inlineData ||
              typeof part.inlineData.mimeType !== "string" ||
              typeof part.inlineData.data !== "string"))
      ))
  ) {
    throw new AIServiceError("The attached AI content is invalid.", {
      code: "invalid_request",
      status: 400,
    });
  }
}
