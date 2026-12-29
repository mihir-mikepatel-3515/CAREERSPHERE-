import { saveTest } from "@/lib/server/ai/usageTracker";
import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { localDevelopment } from "@/lib/server/ai/localPolicy";
import { getProviderConfig } from "@/lib/server/ai/providerConfig";
import { getProviderModels } from "@/lib/server/ai/modelRegistry";
import { AIServiceError } from "@/lib/server/ai/aiErrors";

const ENV_LOCAL_PATH = join(process.cwd(), ".env.local");

function sanitizeEnvValue(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return "";
  if (/[\r\n\0]/.test(trimmed)) return "";
  return trimmed;
}

function upsertEnvLocal(updates) {
  const existing = existsSync(ENV_LOCAL_PATH) ? readFileSync(ENV_LOCAL_PATH, "utf8") : "";
  const lines = existing ? existing.split(/\r?\n/) : [];
  const handled = new Set();

  const nextLines = [];
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (match && Object.prototype.hasOwnProperty.call(updates, match[1])) {
      const key = match[1];
      handled.add(key);
      const val = updates[key];
      if (val !== null) {
        nextLines.push(`${key}=${val}`);
      }
      continue;
    }
    nextLines.push(line);
  }

  for (const [key, val] of Object.entries(updates)) {
    if (!handled.has(key) && val !== null) {
      nextLines.push(`${key}=${val}`);
    }
  }

  const content = nextLines.join("\n").replace(/\n+$/, "") + "\n";
  const tmpPath = join(process.cwd(), `.env.local.tmp.${randomUUID()}`);
  writeFileSync(tmpPath, content, { mode: 0o600, flag: "wx" });
  renameSync(tmpPath, ENV_LOCAL_PATH);
}

async function requireAdmin(request) {
  const user =
    (await getAdminSessionUser(request)) ||
    (await getRequestSessionUser(request));
  const rateLimited = await enforceRateLimit(request, "ai-credentials", {
    userId: user?.id,
    limit: 20,
    windowSeconds: 600,
  });
  if (rateLimited) return { errorResponse: rateLimited };

  if (!user || user.role !== "admin") {
    return {
      errorResponse: NextResponse.json(
        { error: "Administrator access is required." },
        { status: user ? 403 : 401 }
      ),
    };
  }
  return { user };
}

export async function PUT(request) {
  const { errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2048) {
      return NextResponse.json({ error: "Credential request is too large." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Send a valid JSON payload." }, { status: 400 });
  }

  const providerId = typeof body?.provider === "string" ? body.provider.trim() : "";
  const provider = getProviderConfig(providerId);
  if (!provider || !provider.envKey || provider.id === "ollama" || provider.id === "rules") {
    return NextResponse.json(
      { error: "Choose a supported cloud AI provider." },
      { status: 400 }
    );
  }

  if (!localDevelopment) {
    return NextResponse.json(
      {
        error: `Runtime .env.local editing is disabled in hosted deployments. Configure ${provider.envKey} in your hosting provider's encrypted environment variables and redeploy.`,
        code: "hosted_env_readonly",
      },
      { status: 501 }
    );
  }

  const apiKey = sanitizeEnvValue(body?.apiKey);
  if (!apiKey) {
    return NextResponse.json(
      { error: `Enter a valid ${provider.envKey} value.` },
      { status: 400 }
    );
  }

  const prevEnv = {};
  const aliases = provider.envAliases?.length ? provider.envAliases : [provider.envKey];
  for (const key of aliases) {
    prevEnv[key] = process.env[key];
    if (key !== provider.envKey) {
      delete process.env[key];
    }
  }
  const verification = "CAREERSPHERE_VERIFIED_FREE_ACCOUNTS";
  const verified = (process.env[verification] || "").split(",").map(value => value.trim());
  const recheckTier = verified.includes(providerId) && prevEnv[provider.envKey] !== apiKey;
  if (recheckTier) {
    prevEnv[verification] = process.env[verification];
    process.env[verification] = verified.filter(id => id !== providerId).join(",");
  }
  process.env[provider.envKey] = apiKey;

  const started = Date.now();
  const testedAt = new Date().toISOString();

  try {
    const models = await getProviderModels(providerId, { refresh: true });
    const compatibleModels = models.filter(
      (m) => m.compatible !== false && m.textGeneration !== false
    );

    const envUpdates = { [provider.envKey]: apiKey };
    for (const key of aliases) {
      if (key !== provider.envKey) envUpdates[key] = null;
    }
    if (recheckTier) envUpdates[verification] = process.env[verification];
    upsertEnvLocal(envUpdates);

    const testResult = {
      ...(globalThis.__careerSphereAITests?.[providerId] || {}),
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
    saveTest(providerId, testResult);

    return NextResponse.json(
      {
        success: true,
        provider: provider.name,
        providerId,
        configured: true,
        hasCredential: true,
        activeEnvKey: provider.envKey,
        availableModels: models.length,
        compatibleModels: compatibleModels.length,
        models,
        durationMs: testResult.durationMs,
        testedAt,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    for (const [key, oldVal] of Object.entries(prevEnv)) {
      if (oldVal === undefined) delete process.env[key];
      else process.env[key] = oldVal;
    }
    globalThis.__careerSphereAIModelCache?.delete(providerId);

    const message =
      error instanceof AIServiceError
        ? error.diagnostic || error.message
        : `Could not verify ${provider.name} credentials.`;
    const status = error instanceof AIServiceError ? error.providerStatus || error.status : 502;
    return NextResponse.json(
      { error: message, code: error?.code || "verification_failed" },
      { status, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}

export async function DELETE(request) {
  const { errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const providerId = String(searchParams.get("provider") || "").trim();
  const provider = getProviderConfig(providerId);
  if (!provider || !provider.envKey || provider.id === "ollama" || provider.id === "rules") {
    return NextResponse.json(
      { error: "Choose a supported cloud AI provider." },
      { status: 400 }
    );
  }

  if (!localDevelopment) {
    return NextResponse.json(
      {
        error: `Runtime .env.local editing is disabled in hosted deployments. Remove ${provider.envKey} in your hosting provider's environment settings.`,
        code: "hosted_env_readonly",
      },
      { status: 501 }
    );
  }

  const aliases = provider.envAliases?.length ? provider.envAliases : [provider.envKey];
  const envUpdates = {};
  for (const key of aliases) {
    delete process.env[key];
    envUpdates[key] = null;
  }
  upsertEnvLocal(envUpdates);

  globalThis.__careerSphereAIModelCache?.delete(providerId);
  saveTest(providerId, null);
  if (globalThis.__careerSphereAITests) {
    delete globalThis.__careerSphereAITests[providerId];
  }

  return NextResponse.json(
    {
      success: true,
      provider: provider.name,
      providerId,
      configured: false,
      hasCredential: false,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
