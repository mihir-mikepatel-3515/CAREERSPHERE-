import { NextResponse } from "next/server";
import {
  getConfiguredProviderStatuses,
  getConfiguredModelId,
} from "@/lib/server/ai/providerConfig";
import { getRequestSessionUser } from "@/lib/server/authStore";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const lastTests = globalThis.__careerSphereAITests || {};
  const providers = getConfiguredProviderStatuses(lastTests).map((provider) => ({
    ...provider,
    defaultModel: provider.isDefault ? getConfiguredModelId(provider.id) : "",
  }));

  return NextResponse.json({
    providers,
    defaultProvider: providers.find((provider) => provider.isDefault)?.id || "",
    fallbackEnabled:
      String(process.env.AI_ENABLE_FALLBACK || "").toLowerCase() === "true",
  });
}
