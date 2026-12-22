import { AIServiceError } from "./aiErrors";
import { getConfiguredModelId } from "./providerConfig";
import { listProviderModels } from "./providerRegistry";

const MODEL_CACHE_MS = 5 * 60 * 1000;

function getModelCache() {
  if (!globalThis.__careerSphereAIModelCache) {
    globalThis.__careerSphereAIModelCache = new Map();
  }
  return globalThis.__careerSphereAIModelCache;
}

export async function getProviderModels(providerId, { refresh = false } = {}) {
  const cache = getModelCache();
  const cached = cache.get(providerId);

  if (providerId !== "ollama" && !refresh && cached && Date.now() - cached.loadedAt < MODEL_CACHE_MS) {
    return cached.models;
  }

  const models = await listProviderModels(providerId);
  cache.set(providerId, { models, loadedAt: Date.now() });
  return models;
}

export async function resolveProviderModel(providerId, requestedModel, feature) {
  const models = await getProviderModels(providerId);
  if (!models.length) {
    throw new AIServiceError(
      "No text-generation models are currently available for this provider.",
      { code: "no_models", status: 503 }
    );
  }

  const requested = String(
    requestedModel || getConfiguredModelId(providerId, feature)
  ).trim();
  if (requested) {
    const match = models.find((item) => item.id === requested);
    if (!match) {
      throw new AIServiceError(
        "The selected model is not available for this provider account. Refresh the model list and choose another model.",
        { code: "unsupported_model", status: 400 }
      );
    }
    return match.id;
  }

  return models[0].id;
}
