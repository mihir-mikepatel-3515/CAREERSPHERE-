export const PENDING_APPLICATION_KEY = "careersphere_pending_job_application";
export const PENDING_APPLICATION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function isSafeJobReturnPath(value) {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") || value.startsWith("//")) {
    return false;
  }
  if (/[\\\u0000-\u001f]/.test(value)) return false;

  try {
    const url = new URL(value, "https://careersphere.invalid");
    return url.origin === "https://careersphere.invalid" &&
      /^\/(?:candidate\/jobs|jobs)\/[^/]+$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function createPendingApplicationIntent({
  jobId,
  source = "",
  returnTo,
  accountId,
  timestamp = Date.now(),
}) {
  return {
    version: 1,
    jobId: String(jobId || "").trim().slice(0, 300),
    source: String(source || "").trim().slice(0, 120),
    returnTo: String(returnTo || "").trim(),
    accountId: String(accountId || "").trim().slice(0, 100),
    timestamp,
  };
}

export function parsePendingApplicationIntent(value, { now = Date.now(), accountId } = {}) {
  let intent = value;
  if (typeof intent === "string") {
    try {
      intent = JSON.parse(intent);
    } catch {
      return null;
    }
  }
  if (!intent || typeof intent !== "object" || Array.isArray(intent)) return null;
  if (
    intent.version !== 1 ||
    typeof intent.jobId !== "string" ||
    !intent.jobId.trim() ||
    intent.jobId.length > 300 ||
    typeof intent.source !== "string" ||
    intent.source.length > 120 ||
    typeof intent.accountId !== "string" ||
    !intent.accountId.trim() ||
    (accountId && intent.accountId !== accountId) ||
    !isSafeJobReturnPath(intent.returnTo) ||
    !Number.isFinite(intent.timestamp) ||
    intent.timestamp > now ||
    now - intent.timestamp > PENDING_APPLICATION_MAX_AGE_MS
  ) {
    return null;
  }

  return createPendingApplicationIntent(intent);
}
