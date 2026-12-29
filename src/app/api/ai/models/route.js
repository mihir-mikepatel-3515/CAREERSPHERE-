import { eligibleModel } from "@/lib/server/ai/costGuard.mjs";
import { policy } from "@/lib/server/ai/localPolicy";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderCatalogMeta, getProviderModels } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function GET(request) {
  const user = (await getAdminSessionUser(request)) || (await getRequestSessionUser(request));
  const rateLimited = await enforceRateLimit(request, "ai-models", { userId: user?.id, limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const url = new URL(request.url);
  const provider = url.searchParams.get("provider") || "";
  const refresh = url.searchParams.get("refresh") === "1";
  const compatibleOnly = url.searchParams.get("compatibleOnly") === "1";
  if (!getProviderConfig(provider)) {
    return NextResponse.json(
      { error: "Choose a supported AI provider." },
      { status: 400 }
    );
  }

  try {
    enforceAIReadRateLimit(user.id, "models");
    const catalog = await getProviderModels(provider, { refresh, compatibleOnly });
    const settings = policy();
    const models = catalog.map(model => ({
      ...model, eligible: eligibleModel(provider, model, settings),
    })).filter(model => user.role === "admin" || model.eligible);
    return NextResponse.json({
      provider,
      models,
      meta: getProviderCatalogMeta(provider),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof AIServiceError
            ? error.message
            : "Unable to load models from this provider.",
      },
      { status: error instanceof AIServiceError ? error.status : 503 }
    );
  }
}
