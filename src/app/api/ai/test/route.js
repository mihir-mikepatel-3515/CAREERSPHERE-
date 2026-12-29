import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels, resolveProviderModel } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { generateWithProvider } from "@/lib/server/ai/providerRegistry";
import { recordAIUsage, saveTest, testHistory } from "@/lib/server/ai/usageTracker";
import { isAvailable } from "@/lib/server/ai/providerConfig";
import { offline } from "@/lib/server/ai/offline.mjs";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function POST(request) {
  const user = (await getAdminSessionUser(request)) || (await getRequestSessionUser(request));
  const rateLimited = await enforceRateLimit(request, "ai-provider-test", { userId: user?.id, limit: 20, windowSeconds: 600 });
  if (rateLimited) return rateLimited;
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { error: "Administrator access is required." },
      { status: user ? 403 : 401 }
    );
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2000) {
      return NextResponse.json({ error: "Connection test request is too large." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Send a valid provider selection." }, { status: 400 });
  }

  const providerId = typeof body?.provider === "string" ? body.provider : "";
  const mode = body?.mode === "inference" ? "inference" : "connection";
  const requestedModel = typeof body?.model === "string" ? body.model.trim() : "";

  const provider = getProviderConfig(providerId);
  if (!provider) {
    return NextResponse.json({ error: "Choose a supported AI provider." }, { status: 400 });
  }

  try {
    enforceAIReadRateLimit(user.id, "provider-test", 20);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: error.status || 429 });
  }

  const started = Date.now();
  const testedAt = new Date().toISOString();
  const prev = testHistory()[providerId] || {};
  let model = "auto";
  function finish(fields, status = 200) {
    const result = {
      ...prev, testedAt, mode, durationMs: Date.now() - started,
      success: status === 200, error: "", code: "", httpStatus: status,
      inferenceVerified: false, model: "", replyPreview: "", usage: null, ...fields,
    };
    saveTest(providerId, result);
    recordAIUsage({
      provider: providerId, feature: "test-" + mode,
      model: mode === "connection" ? "catalog" : model,
      status: result.success ? "success" : "error", durationMs: result.durationMs,
      httpStatus: status, errorCategory: result.code, ...fields.usage,
    });
    return NextResponse.json({ ...result, provider: provider.name }, { status });
  }

  try {
    if (mode === "connection") {
      const models = await getProviderModels(providerId, { refresh: true });
      return finish({
        status: "models_loaded", lastConnectedAt: testedAt, lastSuccessAt: testedAt,
        availableModels: models.length,
        compatibleModels: models.filter(m => m.compatible !== false && m.textGeneration !== false).length,
      });
    }
    if (!isAvailable(providerId)) {
      return NextResponse.json({ error: "Provider unavailable under the current configuration.", code: "policy_blocked" }, {status:403});
    }
    model = await resolveProviderModel(providerId, requestedModel, "admin-test");
    const rules = providerId === "rules";
    const reply = rules
      ? { text: offline({feature:"resume-assist",messages:[{content:JSON.stringify({summary:"i test software"})}]}) }
      : await generateWithProvider(providerId, {
          model, system: "Answer with the requested word only.",
          messages: [{ role: "user", content: "Reply with OK" }],
          maxOutputTokens: 20, signal: request.signal,
        });
    if (!reply.text?.trim()) throw new AIServiceError("No usable text returned.", {code:"empty_response",status:502});
    if (!rules && !/^["'*\s]*ok[.!'"*\s]*$/i.test(reply.text)) {
      throw new AIServiceError("The response did not match the requested OK.", {code:"unexpected_response",status:502});
    }
    return finish({
      status: rules ? "rules_ready" : "inference_verified", lastInferenceAt: testedAt,
      lastSuccessAt: testedAt, inferenceVerified: !rules, model,
      replyPreview: rules ? "Local formatting verified" : "OK",
      usage: reply.usage ? { inputTokens: reply.usage.inputTokens, outputTokens: reply.usage.outputTokens } : null,
    });
  } catch (error) {
    const known = error instanceof AIServiceError;
    const status = known ? error.providerStatus || error.status : 503;
    const code = error.providerStatus === 400 && mode === "connection" ? "invalid_request"
      : known ? error.code : "connection_failed";
    return finish({
      code, status: code === "policy_blocked" ? code : mode === "connection" ? "connection_failed" : "inference_failed",
      error: known ? error.diagnostic || ("HTTP " + status + " · " + error.message) : "Provider unavailable. Retry shortly.",
      ...(mode === "connection" ? {availableModels:0,compatibleModels:0} : {model,lastInferenceAt:testedAt}),
    }, status);
  }
}
