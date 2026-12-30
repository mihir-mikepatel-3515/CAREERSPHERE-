import { automaticModel, eligibleModel } from "./costGuard.mjs";
import { policy } from "./localPolicy";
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

const pending = new Map();

export async function getProviderModels(providerId, { refresh = false, compatibleOnly = false } = {}) {
  const cache = getModelCache();
  const cached = cache.get(providerId);

  let entry = cached;
  if (providerId === "ollama" || refresh || !cached || Date.now() - cached.loadedAt >= MODEL_CACHE_MS) {
    try {
      if (!pending.has(providerId)) {
        pending.set(providerId, listProviderModels(providerId, { includeAll: true })
          .finally(() => pending.delete(providerId)));
      }
      const models = await pending.get(providerId);
      entry = { models, loadedAt: Date.now(), stale: false };
      cache.set(providerId, entry);
    } catch (err) {
      if (cached?.models?.length) {
        entry = { ...cached, stale: true };
        cache.set(providerId, entry);
        if (refresh || compatibleOnly || providerId === "ollama") throw err;
      } else {
        throw err;
      }
    }
  }

  const list = entry?.models || [];
  return compatibleOnly ? list.filter((m) => m.compatible !== false && m.textGeneration !== false) : list;
}

export function getProviderCatalogMeta(providerId) {
  const cached = getModelCache().get(providerId);
  if (!cached) return { loadedAt: null, stale: false, totalCount: 0, compatibleCount: 0 };
  const totalCount = cached.models?.length || 0;
  const compatibleCount = (cached.models || []).filter((m) => m.compatible !== false && m.textGeneration !== false).length;
  return {
    loadedAt: cached.loadedAt ? new Date(cached.loadedAt).toISOString() : null,
    stale: Boolean(cached.stale),
    totalCount,
    compatibleCount,
  };
}

export async function resolveProviderModel(providerId, requestedModel, feature) {
  const models = await getProviderModels(providerId, { compatibleOnly: true });
  if (!models.length) {
    throw new AIServiceError(
      "No text-generation models are currently available for this provider.",
      { code: "no_models", status: 503 }
    );
  }

  const settings = policy();
  const requested = String(
    requestedModel || getConfiguredModelId(providerId, feature)
  ).trim();
  if (requested && requested !== "auto" && (requestedModel || models.some(m => m.id === requested && eligibleModel(providerId,m,settings)))) {
    const match = models.find((item) => item.id === requested);
    if (!match) {
      throw new AIServiceError(
        "The selected model is not available or is incompatible with text generation. Refresh the model list and choose another model.",
        { code: "unsupported_model", status: 400 }
      );
    }
    if (!eligibleModel(providerId, match, settings)) {
      throw new AIServiceError("This model is blocked by the current policy.", { code: "policy_blocked", status: 403 });
    }
    return match.id;
  }

  const model = automaticModel(providerId, models, settings);
  if (!model) throw new AIServiceError("No compatible model is eligible under this policy.", { code: "policy_blocked", status: 403 });
  return model;
}
