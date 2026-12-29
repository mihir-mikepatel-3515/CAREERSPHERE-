import { eligibleModel } from "./costGuard.mjs";
import { localModels, localChat } from "./providers/ollama";
import { AIServiceError } from "./aiErrors";
import { getProviderApiKey, getProviderConfig, isAvailable } from "./providerConfig";
import { policy } from "./localPolicy";
import * as anthropic from "./providers/anthropic";
import * as gemini from "./providers/gemini";
import * as openai from "./providers/openai";
import * as openaiCompatible from "./providers/openaiCompatible";

export async function listProviderModels(providerId, { includeAll = true } = {}) {
  const provider = getProviderConfig(providerId);
  if (!provider) {
    throw new AIServiceError("Choose a supported AI provider.", {
      code: "invalid_provider",
      status: 400,
    });
  }
  if (providerId === "rules") {
    return [
      {
        id: "templates",
        name: "Local rules · no AI",
        category: "deterministic",
        compatible: true,
        textGeneration: true,
        free: true,
      },
    ];
  }
  if (providerId === "ollama") {
    return localModels();
  }

  const apiKey = getProviderApiKey(providerId);
  if (!apiKey) {
    throw new AIServiceError(`${provider.name} is not configured. Set ${provider.envKey} in .env.local or the server environment.`, {
      code: "not_configured",
      status: 503,
    });
  }

  let models = [];
  if (provider.adapter === "openai") models = await openai.listModels(apiKey);
  else if (provider.adapter === "anthropic") models = await anthropic.listModels(apiKey);
  else if (provider.adapter === "gemini") models = await gemini.listModels(apiKey);
  else models = await openaiCompatible.listModels(provider, apiKey);

  if (provider.id === "openrouter" && !includeAll) {
    const freeModels = models.filter((m) => m.id.endsWith(":free"));
    return [
      { id: "openrouter/free", name: "Free Model Router (auto-select)", category: "router", compatible: true, textGeneration: true, free: true },
      ...freeModels,
    ];
  }

  return models;
}

export async function generateWithProvider(providerId, options) {
  if (providerId !== "rules" && !isAvailable(providerId) && !getProviderApiKey(providerId)) {
    throw new AIServiceError("Provider is not configured on this server.", {
      code: "not_configured",
      status: 503,
    });
  }
  const provider = getProviderConfig(providerId);
  if (!provider) {
    throw new AIServiceError("Choose a supported AI provider.", {
      code: "invalid_provider",
      status: 400,
    });
  }
  const settings = policy();
  if (!eligibleModel(providerId, { id: options.model }, settings)) {
    throw new AIServiceError("This provider or model is disabled by the current routing or cost policy.", {
      code: "policy_blocked", status: 403,
    });
  }
  if (providerId === "ollama") return localChat(options);

  const apiKey = getProviderApiKey(providerId);
  if (!apiKey) {
    throw new AIServiceError(`${provider.name} is not configured on this server.`, {
      code: "not_configured",
      status: 503,
    });
  }

  if (provider.adapter === "openai") return openai.generate(apiKey, options);
  if (provider.adapter === "anthropic") return anthropic.generate(apiKey, options);
  if (provider.adapter === "gemini") return gemini.generate(apiKey, options);
  return openaiCompatible.generate(provider, apiKey, options);
}
