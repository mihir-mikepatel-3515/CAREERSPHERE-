import { AIServiceError } from "./aiErrors";
import { getProviderApiKey, getProviderConfig } from "./providerConfig";
import * as anthropic from "./providers/anthropic";
import * as gemini from "./providers/gemini";
import * as openai from "./providers/openai";
import * as openaiCompatible from "./providers/openaiCompatible";

export async function listProviderModels(providerId) {
  const provider = getProviderConfig(providerId);
  const apiKey = getProviderApiKey(providerId);

  if (!provider) {
    throw new AIServiceError("Choose a supported AI provider.", {
      code: "invalid_provider",
      status: 400,
    });
  }

  if (!apiKey) {
    throw new AIServiceError(`${provider.name} is not configured on this server.`, {
      code: "not_configured",
      status: 503,
    });
  }

  if (provider.adapter === "openai") return openai.listModels(apiKey);
  if (provider.adapter === "anthropic") return anthropic.listModels(apiKey);
  if (provider.adapter === "gemini") return gemini.listModels(apiKey);
  const models = await openaiCompatible.listModels(provider, apiKey);
  if (provider.id !== "openrouter") return models;

  const freeModels = models.filter((model) => model.id.endsWith(":free"));
  return [
    { id: "openrouter/free", name: "Free Model Router (auto-select)" },
    ...freeModels,
  ];
}

export async function generateWithProvider(providerId, options) {
  const provider = getProviderConfig(providerId);
  const apiKey = getProviderApiKey(providerId);

  if (!provider) {
    throw new AIServiceError("Choose a supported AI provider.", {
      code: "invalid_provider",
      status: 400,
    });
  }

  if (!apiKey) {
    throw new AIServiceError(`${provider.name} is not configured on this server.`, {
      code: "not_configured",
      status: 503,
    });
  }

  if (provider.adapter === "openai") {
    return openai.generate(apiKey, options);
  }
  if (provider.adapter === "anthropic") {
    return anthropic.generate(apiKey, options);
  }
  if (provider.adapter === "gemini") {
    return gemini.generate(apiKey, options);
  }
  return openaiCompatible.generate(provider, apiKey, options);
}
