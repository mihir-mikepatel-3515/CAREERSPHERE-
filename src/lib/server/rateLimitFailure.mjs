export function rateLimitFailure(scope, error) {
  // PostgREST errors may contain arbitrary SQL, URLs or headers. Never log their text.
  const code = String(error?.code || "");
  let reason = "rpc-failed";
  if (!error) reason = "missing-or-invalid-server-config";
  else if (/fetch failed|ECONNREFUSED|timeout|aborted/i.test(error.message)) reason = "supabase-unreachable";
  else if (["PGRST202", "42883", "42P01"].includes(code)) reason = "missing-schema-or-rpc";
  else if (["42501", "PGRST301"].includes(code) || /invalid api key/i.test(error.message)) reason = "permission-or-key";
  else if (code === "INVALID_RESULT") reason = "invalid-rpc-response";
  const message = scope === "admin-login"
    ? "Administrator sign-in is temporarily unavailable. Please try again shortly."
    : "This service is temporarily unavailable. Please try again shortly.";
  return { message, reason, code: /^(?:PGRST\d{3}|[0-9A-Z]{5})$/.test(code) ? code : undefined };
}
