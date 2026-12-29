const APYHUB_SUBMIT_URL = "https://api.eu.apyhub.com/sharpapi/paraphrase-text/paraphrase";
const APYHUB_STATUS_BASE_URL = "https://api.eu.apyhub.com/sharpapi/api/v1/content/paraphrase/job/status";

const DEFAULT_VOICE_TONE = "Executive, authoritative, articulate, and polished professional English";
const DEFAULT_CONTEXT =
  "Completely restructure and elevate this career profile into executive, resume-ready prose using strong action verbs, sophisticated professional vocabulary, varied sentence structures, and logical flow. Avoid minor synonym swaps. Preserve every original fact, name, date, qualification, company, skill, project, achievement, contact detail, and numerical value verbatim. Do not summarize, shorten excessively, invent facts, or introduce another person's details.";

function wordSimilarity(a, b) {
  const wa = new Set(String(a || "").toLowerCase().match(/\b[a-z0-9]+\b/g) || []);
  const wb = new Set(String(b || "").toLowerCase().match(/\b[a-z0-9]+\b/g) || []);
  if (!wa.size || !wb.size) return 0;
  let overlap = 0;
  for (const w of wa) if (wb.has(w)) overlap += 1;
  return overlap / Math.max(wa.size, wb.size);
}

export function isApyHubConfigured() {
  return Boolean(String(process.env.APYHUB_API_KEY || "").trim());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJobId(payload) {
  return (
    payload?.job_id ||
    payload?.data?.id ||
    payload?.status_url?.split("/").pop() ||
    ""
  );
}

/**
 * Call ApyHub SharpAPI Paraphrase Text asynchronously (submit -> bounded poll -> result).
 * Server-side only; never exposes APYHUB_API_KEY.
 */
export async function paraphraseWithApyHub({
  content,
  language = "English",
  voiceTone = DEFAULT_VOICE_TONE,
  context = DEFAULT_CONTEXT,
  signal,
  maxPollAttempts = 20,
  pollIntervalMs = 1500,
}) {
  const token = String(process.env.APYHUB_API_KEY || "").trim();
  if (!token) {
    const err = new Error("ApyHub Paraphrase is not configured (APYHUB_API_KEY missing).");
    err.code = "NOT_CONFIGURED";
    err.status = 503;
    throw err;
  }

  const submitRes = await fetch(APYHUB_SUBMIT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apy-token": token,
    },
    signal,
    body: JSON.stringify({
      content: String(content || "").trim(),
      language,
      voice_tone: voiceTone,
      context,
    }),
  });

  if (!submitRes.ok) {
    const body = await submitRes.json().catch(() => ({}));
    const rawMsg = body?.message || body?.error || "";
    const status = submitRes.status;
    const err = new Error(
      status === 401 || status === 403
        ? "ApyHub authentication failed. Check APYHUB_API_KEY."
        : status === 429
          ? "ApyHub rate limit or quota reached."
          : rawMsg || `ApyHub submit failed (${status}).`
    );
    err.code = status === 429 ? "RATE_LIMITED" : status === 401 || status === 403 ? "AUTH_FAILED" : "UPSTREAM_ERROR";
    err.status = status;
    throw err;
  }

  const submitPayload = await submitRes.json().catch(() => ({}));
  // Some responses may return the paraphrase synchronously
  const syncText = submitPayload?.data?.attributes?.result?.paraphrase;
  if (typeof syncText === "string" && syncText.trim()) {
    return { text: syncText.trim(), provider: "apyhub", model: "sharpapi-paraphrase" };
  }

  const jobId = extractJobId(submitPayload);
  if (!jobId) {
    const err = new Error("ApyHub did not return a job ID.");
    err.code = "INVALID_RESPONSE";
    err.status = 502;
    throw err;
  }

  for (let attempt = 0; attempt < maxPollAttempts; attempt += 1) {
    if (signal?.aborted) {
      const err = new Error("ApyHub paraphrase request timed out.");
      err.code = "TIMEOUT";
      err.status = 504;
      throw err;
    }
    if (attempt > 0) await sleep(pollIntervalMs);

    const statusRes = await fetch(`${APYHUB_STATUS_BASE_URL}/${encodeURIComponent(jobId)}`, {
      method: "GET",
      headers: { "apy-token": token },
      signal,
    });

    if (!statusRes.ok) {
      if (statusRes.status === 429) {
        const err = new Error("ApyHub rate limit reached while checking status.");
        err.code = "RATE_LIMITED";
        err.status = 429;
        throw err;
      }
      if (statusRes.status === 401 || statusRes.status === 403 || statusRes.status === 404) {
        const err = new Error(`ApyHub job status check failed (${statusRes.status}).`);
        err.code = "STATUS_ERROR";
        err.status = statusRes.status;
        throw err;
      }
      continue;
    }

    const statusPayload = await statusRes.json().catch(() => ({}));
    const jobStatus = String(statusPayload?.data?.attributes?.status || statusPayload?.status || "").toLowerCase();

    if (jobStatus === "success" || jobStatus === "completed") {
      const rewritten = statusPayload?.data?.attributes?.result?.paraphrase;
      if (typeof rewritten === "string" && rewritten.trim()) {
        return {
          text: rewritten.trim(),
          provider: "apyhub",
          model: "sharpapi-paraphrase",
          similarity: Number(wordSimilarity(content, rewritten).toFixed(2)),
        };
      }
      const err = new Error("ApyHub completed without returning rewritten text.");
      err.code = "EMPTY_RESULT";
      err.status = 502;
      throw err;
    }

    if (jobStatus === "failed" || jobStatus === "error") {
      const err = new Error("ApyHub paraphrase job failed.");
      err.code = "JOB_FAILED";
      err.status = 502;
      throw err;
    }
  }

  const err = new Error("ApyHub paraphrase job timed out before completing.");
  err.code = "TIMEOUT";
  err.status = 504;
  throw err;
}
