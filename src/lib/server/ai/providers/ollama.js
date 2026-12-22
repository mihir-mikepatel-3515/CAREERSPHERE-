import "server-only";
import { AIServiceError } from "../aiErrors";
import { localDevelopment, policy } from "../localPolicy";

async function call(endpoint, body, signal) {
  if (!localDevelopment)
    throw new AIServiceError("Local inference is unavailable.", {
      code: "not_configured",
      status: 503,
    });
  const timeout = AbortSignal.timeout(body ? 32000 : 2500);
  try {
    const res = await fetch("http://127.0.0.1:11434/api/" + endpoint, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok)
      throw new AIServiceError("Local model request failed.", {
        code: res.status === 429 ? "rate_limit" : "unavailable",
        status: 503,
        retryable: res.status >= 500,
      });
    return await res.json();
  } catch (error) {
    if (signal?.aborted || error instanceof AIServiceError) throw error;
    throw new AIServiceError(
      timeout.aborted
        ? "Local model timed out."
        : "Cannot connect to local Ollama.",
      { code: timeout.aborted ? "timeout" : "connection_failed", status: 503 },
    );
  }
}
export async function localModels() {
  const data = await call("tags");
  return (data.models || [])
    .filter(
      (m) =>
        !m.remote_host && ["qwen2.5:0.5b", "qwen2.5:1.5b"].includes(m.name),
    )
    .map((m) => ({ id: m.name, name: m.name }));
}
export async function localChat({
  model,
  system,
  messages,
  signal,
  maxOutputTokens,
  format,
}) {
  if (!policy().enabled || !["qwen2.5:0.5b", "qwen2.5:1.5b"].includes(model))
    throw new AIServiceError("Local model disabled.", {
      code: "not_configured",
      status: 503,
    });
  const data = await call(
    "chat",
    {
      model,
      stream: false,
      format,
      keep_alive: "1m",
      options: {
        temperature: 0,
        num_ctx: 4096,
        num_predict: Math.min(700, maxOutputTokens || 400),
      },
      messages: [{ role: "system", content: system }, ...messages],
    },
    signal,
  );
  const text = data.message?.content?.trim();
  if (!text || data.done_reason === "length")
    throw new AIServiceError("Incomplete local response.", {
      code: "invalid_response",
      status: 502,
    });
  return {
    text,
    usage: {
      inputTokens: data.prompt_eval_count,
      outputTokens: data.eval_count,
    },
  };
}
