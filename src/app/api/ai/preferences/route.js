import { NextResponse } from "next/server";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { getProviderModels } from "@/lib/server/ai/modelRegistry";
import { getProviderConfig, getProviderApiKey } from "@/lib/server/ai/providerConfig";
import {
  findServerUserById,
  getRequestSessionUser,
  readServerUsers,
  writeServerUsers,
} from "@/lib/server/authStore";
import { enforceAIReadRateLimit } from "@/lib/server/ai/requestValidator";

export async function GET(request) {
  const sessionUser = await getRequestSessionUser(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  const user = findServerUserById(sessionUser.id);
  return NextResponse.json({
    preferences: user?.aiPreferences || { provider: "", model: "" },
  });
}

export async function PUT(request) {
  const sessionUser = await getRequestSessionUser(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }

  try {
    enforceAIReadRateLimit(sessionUser.id, "preferences", 30);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status || 429 }
    );
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 2000) {
      return NextResponse.json({ error: "AI preferences are too large." }, {
        status: 413,
      });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Send valid AI preferences." }, {
      status: 400,
    });
  }

  const providerId = typeof body?.provider === "string" ? body.provider.trim() : "";
  const modelId = typeof body?.model === "string" ? body.model.trim() : "";
  if (providerId && (!getProviderConfig(providerId) || !getProviderApiKey(providerId))) {
    return NextResponse.json(
      { error: "That AI provider is not configured for this account." },
      { status: 400 }
    );
  }

  if (modelId && !providerId) {
    return NextResponse.json(
      { error: "Choose an AI provider before saving a model preference." },
      { status: 400 }
    );
  }

  if (modelId) {
    try {
      const models = await getProviderModels(providerId);
      if (!models.some((model) => model.id === modelId)) {
        return NextResponse.json(
          { error: "Choose a model currently available from that provider." },
          { status: 400 }
        );
      }
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof AIServiceError
              ? error.message
              : "Could not verify the selected model.",
        },
        { status: error instanceof AIServiceError ? error.status : 503 }
      );
    }
  }

  const users = readServerUsers();
  const userIndex = users.findIndex((user) => user.id === sessionUser.id);
  if (userIndex < 0) {
    return NextResponse.json(
      { error: "Account preferences cannot be saved by the current server storage." },
      { status: 503 }
    );
  }

  users[userIndex] = {
    ...users[userIndex],
    aiPreferences: { provider: providerId, model: modelId },
  };
  try {
    writeServerUsers(users, { requirePersistence: true });
  } catch {
    return NextResponse.json(
      { error: "Account preferences could not be saved to server storage." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    preferences: { provider: providerId, model: modelId },
  });
}
