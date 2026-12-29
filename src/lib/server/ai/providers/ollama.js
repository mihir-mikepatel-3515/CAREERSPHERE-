import "server-only";
import { AIServiceError } from "../aiErrors";
import { localDevelopment, policy } from "../localPolicy";

function resolveSafeOllamaBaseUrl() {
  const raw = process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434";
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol !== "http:" || parsed.username || parsed.password || parsed.search || parsed.hash ||
      !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname)
    ) {
      return "http://127.0.0.1:11434";
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "").replace(/\/api$/, "");
  } catch {
    return "http://127.0.0.1:11434";
  }
}

async function call(endpoint, body, signal) {
  if (!localDevelopment) {
    throw new AIServiceError("Local Ollama inference is available only in local Mac development.", {
      code: "not_configured",
      status: 503,
    });
  }
  const baseUrl = resolveSafeOllamaBaseUrl();
  const timeout = AbortSignal.timeout(body ? 45000 : 3000);
  try {
    const res = await fetch(`${baseUrl}/api/${endpoint}`, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      throw new AIServiceError("Local model request failed.", {
        code: res.status === 429 ? "rate_limit" : "unavailable",
        status: 503,
        retryable: res.status >= 500,
      });
    }
    return await res.json();
  } catch (error) {
    if (signal?.aborted || error instanceof AIServiceError) throw error;
    throw new AIServiceError(
      timeout.aborted
        ? "Local model timed out (first load may still be warming up)."
        : "Ollama is offline. Start Ollama or choose another provider.",
      { code: timeout.aborted ? "timeout" : "connection_failed", status: 503 }
    );
  }
}

export async function localModels() {
  const data = await call("tags");
  const rows = Array.isArray(data.models) ? data.models : [];
  return rows
    .filter((m) => !m.remote_host && m.name)
    .map((m) => {
      const compatible = !/embed/i.test(m.name);
      return {
        id: m.name,
        name: m.name,
        category: compatible ? "chat" : "embedding",
        compatible,
        textGeneration: compatible,
        free: true,
        size: Number.isFinite(m.size) ? m.size : null,
        quantization: m.details?.quantization_level || null,
        contextWindow: Number.isFinite(m.details?.context_length) ? m.details.context_length : null,
      };
    });
}

export async function localChat({
  model,
  system,
  messages,
  signal,
  maxOutputTokens,
  format,
}) {
  if (!policy().enabled) {
    throw new AIServiceError("Local Ollama is disabled in AI Settings.", {
      code: "not_configured",
      status: 503,
    });
  }
  const activeModel = String(model || policy().model || "qwen2.5:0.5b").trim();
  const data = await call(
    "chat",
    {
      model: activeModel,
      stream: false,
      format,
      keep_alive: "2m",
      options: {
        temperature: 0,
        num_ctx: 4096,
        num_predict: Math.min(700, maxOutputTokens || 400),
      },
      messages: [
        ...(system ? [{ role: "system", content: system }] : []),
        ...messages,
      ],
    },
    signal
  );
  const text = data.message?.content?.trim();
  if (!text) {
    throw new AIServiceError("Incomplete local response.", {
      code: "invalid_response",
      status: 502,
    });
  }
  return {
    text,
    usage: {
      inputTokens: data.prompt_eval_count ?? null,
      outputTokens: data.eval_count ?? null,
    },
  };
}
