import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels, resolveProviderModel } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { generateWithProvider } from "@/lib/server/ai/providerRegistry";
import { policy } from "@/lib/server/ai/localPolicy";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "ai-provider-test", { limit: 20, windowSeconds: 600 });
  if (rateLimited) return rateLimited;
  const user = (await getAdminSessionUser(request)) || (await getRequestSessionUser(request));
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
  const allowPaidConfirm = Boolean(body?.allowPaidConfirm);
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

  try {
    if (mode === "connection") {
      const models = await getProviderModels(providerId, { refresh: true });
      const compatibleModels = models.filter((m) => m.compatible !== false && m.textGeneration !== false);
      const prev = globalThis.__careerSphereAITests?.[providerId] || {};
      const result = {
        ...prev,
        testedAt,
        lastConnectedAt: testedAt,
        lastSuccessAt: testedAt,
        durationMs: Date.now() - started,
        success: true,
        status: "models_loaded",
        availableModels: models.length,
        compatibleModels: compatibleModels.length,
        error: "",
      };
      globalThis.__careerSphereAITests = { ...(globalThis.__careerSphereAITests || {}), [providerId]: result };
      return NextResponse.json({ success: true, mode, provider: provider.name, ...result });
    }

    // Real AI Response test (mode === "inference")
    if (providerId === "rules") {
      const prev = globalThis.__careerSphereAITests?.rules || {};
      const result = {
        ...prev,
        testedAt,
        lastConnectedAt: prev.lastConnectedAt || testedAt,
        lastInferenceAt: testedAt,
        lastSuccessAt: testedAt,
        durationMs: Date.now() - started,
        success: true,
        inferenceVerified: true,
        status: "inference_verified",
        model: "templates",
        replyPreview: "Offline deterministic rules ready.",
        error: "",
      };
      globalThis.__careerSphereAITests = { ...(globalThis.__careerSphereAITests || {}), rules: result };
      return NextResponse.json({
        success: true,
        mode,
        provider: provider.name,
        ...result,
      });
    }

    const settings = policy();
    if (!provider.freeTierEligible && !allowPaidConfirm && !settings.allowPaid) {
      return NextResponse.json(
        {
          error: `${provider.name} is a paid API. Confirm billable test or enable paid usage before running an inference test.`,
          code: "paid_confirmation_required",
        },
        { status: 403 }
      );
    }

    const activeModel = await resolveProviderModel(providerId, requestedModel, "admin-test");
    const reply = await generateWithProvider(providerId, {
      model: activeModel,
      system: "Respond concisely.",
      messages: [{ role: "user", content: "Reply with the single word READY." }],
      maxOutputTokens: 16,
      signal: request.signal,
    });

    const prev = globalThis.__careerSphereAITests?.[providerId] || {};
    const result = {
      ...prev,
      testedAt,
      lastInferenceAt: testedAt,
      lastSuccessAt: testedAt,
      durationMs: Date.now() - started,
      success: true,
      inferenceVerified: true,
      status: "inference_verified",
      model: activeModel,
      replyPreview: String(reply.text || "").slice(0, 80),
      usage: reply.usage || null,
      error: "",
    };
    globalThis.__careerSphereAITests = { ...(globalThis.__careerSphereAITests || {}), [providerId]: result };
    return NextResponse.json({ success: true, mode, provider: provider.name, ...result });
  } catch (error) {
    const code = error instanceof AIServiceError ? error.code : "connection_failed";
    const statusLabel =
      code === "authentication"
        ? "auth_failed"
        : code === "unsupported_model" || code === "no_models"
          ? "model_unavailable"
          : code === "rate_limit"
            ? "rate_limited"
            : code === "billing"
              ? "quota_exhausted"
              : "connection_failed";
    const message = error instanceof AIServiceError ? error.message : "The provider test failed.";
    const prev = globalThis.__careerSphereAITests?.[providerId] || {};
    const result = {
      ...prev,
      testedAt,
      durationMs: Date.now() - started,
      success: false,
      status: statusLabel,
      code,
      error: message,
    };
    globalThis.__careerSphereAITests = { ...(globalThis.__careerSphereAITests || {}), [providerId]: result };
    return NextResponse.json(
      { error: message, code, testedAt, mode },
      { status: error instanceof AIServiceError ? error.status : 503 }
    );
  }
}
