import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function GET(request) {
  const rateLimited = await enforceRateLimit(request, "ai-models", { limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const user = (await getAdminSessionUser(request)) || (await getRequestSessionUser(request));
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const provider = new URL(request.url).searchParams.get("provider") || "";
  if (!getProviderConfig(provider)) {
    return NextResponse.json(
      { error: "Choose a supported AI provider." },
      { status: 400 }
    );
  }

  try {
    enforceAIReadRateLimit(user.id, "models");
    const models = await getProviderModels(provider);
    return NextResponse.json({ provider, models });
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
