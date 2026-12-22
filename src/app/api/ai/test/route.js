import {generateWithProvider} from "@/lib/server/ai/providerRegistry";
import {getConfiguredModelId} from "@/lib/server/ai/providerConfig";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function POST(request) {
  const rateLimited = await enforceRateLimit(request, "ai-provider-test", { limit: 6, windowSeconds: 600 });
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
      return NextResponse.json({ error: "Connection test request is too large." }, {
        status: 413,
      });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Send a valid provider selection." }, {
      status: 400,
    });
  }
  const providerId = typeof body?.provider === "string" ? body.provider : "";
  const provider = getProviderConfig(providerId);
  if (!provider) {
    return NextResponse.json(
      { error: "Choose a supported AI provider." },
      { status: 400 }
    );
  }

  try {
    enforceAIReadRateLimit(user.id, "provider-test", 6);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status || 429 }
    );
  }

  const started=Date.now();
  const testedAt = new Date().toISOString();
  try {
    const models = await getProviderModels(providerId, { refresh: true });
    if(providerId==="ollama") {
      const reply=await generateWithProvider(providerId,{model:getConfiguredModelId(providerId),system:"Answer briefly.",messages:[{role:"user",content:"Say hello."}],maxOutputTokens:32,signal:request.signal});
      if(!reply.text) throw new Error("Empty response");
    }
    const result = {
      testedAt, durationMs:Date.now()-started,
      success: true,
      availableModels: models.length,
    };
    globalThis.__careerSphereAITests = {
      ...(globalThis.__careerSphereAITests || {}),
      [providerId]: result,
    };
    return NextResponse.json({
      success: true,
      provider: provider.name,
      ...result,
    });
  } catch (error) {
    const result = {
      testedAt,
      success: false,
      code: error instanceof AIServiceError ? error.code : "connection_failed",
    };
    globalThis.__careerSphereAITests = {
      ...(globalThis.__careerSphereAITests || {}),
      [providerId]: result,
    };
    return NextResponse.json(
      {
        error:
          error instanceof AIServiceError
            ? error.message
            : "The provider connection test failed.",
        testedAt,
      },
      { status: error instanceof AIServiceError ? error.status : 503 }
    );
  }
}
