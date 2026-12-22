import {
  localDevelopment,
  policy,
  policySchema,
  savePolicy,
} from "@/lib/server/ai/localPolicy";
import { localModels } from "@/lib/server/ai/providers/ollama";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import {
  getConfiguredProviderStatuses,
  getConfiguredModelId,
} from "@/lib/server/ai/providerConfig";
import {
  getAdminSessionUser,
  getRequestSessionUser,
} from "@/lib/server/authStore";

export async function GET(request) {
  const rateLimited = await enforceRateLimit(request, "ai-providers", {
    limit: 60,
    windowSeconds: 60,
  });
  if (rateLimited) return rateLimited;
  const user =
    (await getAdminSessionUser(request)) ||
    (await getRequestSessionUser(request));
  if (!user) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const lastTests = globalThis.__careerSphereAITests || {};
  const providers = getConfiguredProviderStatuses(lastTests).map(
    (provider) => ({
      ...provider,
      defaultModel: provider.isDefault ? getConfiguredModelId(provider.id) : "",
    }),
  );

  const admin = user.role === "admin";
  const settings = policy();
  const installed = localDevelopment ? await localModels().catch(() => []) : [];
  const available = providers.map((item) =>
    item.id === "ollama"
      ? { ...item, configured: item.configured && installed.length > 0 }
      : item,
  );
  const visible = admin
    ? providers
    : available
        .filter((p) => p.configured)
        .map(({ id, name, configured, freeTierLabel, defaultModel }) => ({
          id,
          name,
          configured,
          freeTierLabel,
          defaultModel,
        }));
  return NextResponse.json(
    {
      providers: visible,
      defaultProvider:
        available.find((p) => p.configured && p.isDefault)?.id || "rules",
      fallbackEnabled: settings.fallback,
      ...(admin
        ? {
            settings,
            installed,
            localDevelopment,
            limit: Number(process.env.AI_REQUESTS_PER_MINUTE) || 8,
          }
        : {}),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PUT(request) {
  const user =
    (await getAdminSessionUser(request)) ||
    (await getRequestSessionUser(request));
  if (!user || user.role !== "admin" || !localDevelopment)
    return NextResponse.json(
      { error: "Administrator required." },
      { status: user ? 403 : 401 },
    );
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const limited = await enforceRateLimit(request, "ai-policy", {
    limit: 20,
    windowSeconds: 600,
  });
  if (limited) return limited;
  const parsed = policySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid routing settings." },
      { status: 400 },
    );
  const settings = parsed.data;
  if (
    settings.enabled &&
    !(await localModels().catch(() => [])).some((m) => m.id === settings.model)
  )
    return NextResponse.json(
      { error: "Start Ollama and install the selected model first." },
      { status: 400 },
    );
  savePolicy(settings);
  return NextResponse.json({ success: true, settings });
}
