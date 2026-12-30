import { permitsGeneration } from "./costGuard.mjs";
import { policy, localDevelopment, DEFAULT_FALLBACK_ORDER } from "./localPolicy";
import {
  AI_PROVIDERS,
  getProviderConfig,
  getProviderCredentialInfo as getCatalogCredentialInfo,
  getProviderApiKey,
} from "./providerCatalog.mjs";
import { getProviderCatalogMeta } from "./modelRegistry";

export { AI_PROVIDERS, getProviderConfig, getProviderApiKey };

export function getProviderCredentialInfo(providerId) {
  return getCatalogCredentialInfo(providerId, localDevelopment);
}

export function isAvailable(id) {
  const current = policy();
  if (current.disabledProviders?.includes(id)) return false;
  if (id === "rules") return true;
  const provider = getProviderConfig(id);
  if (!provider) return false;
  if (!getProviderApiKey(id)) return false;
  return permitsGeneration(id, id==="openrouter"?"openrouter/free":"", current);
}

export function getDefaultProviderId() {
  const settings = policy();
  if (settings.routingMode === "local") {
    return "rules";
  }
  if (isAvailable(settings.preferred)) {
    return settings.preferred;
  }
  const order = settings.fallbackOrder?.length ? settings.fallbackOrder : DEFAULT_FALLBACK_ORDER;
  for (const candidate of order) {
    if (candidate !== "rules" && isAvailable(candidate)) return candidate;
  }
  return "rules";
}

export function getConfiguredModelId(id) {
  const settings = policy();
  if (settings.modelOverrides?.[id]) return settings.modelOverrides[id];
  if (id === "rules") return "templates";
  return "";
}

export function getConfiguredProviderStatuses(lastTests = {}) {
  const current = getDefaultProviderId();
  const settings = policy();
  return AI_PROVIDERS.map(({ id, name, description, envKey, envAliases, freeTierLabel, freeTierEligible, setupUrl }) => {
    const cred = getProviderCredentialInfo(id);
    const enabled = !settings.disabledProviders?.includes(id);
    return {
      id,
      name,
      description,
      configured: isAvailable(id),
      enabled,
      hasCredential: cred.hasCredential,
      activeEnvKey: cred.activeEnvKey,
      aliasDetected: cred.aliasDetected,
      conflictingConfig: cred.conflictingConfig,
      credentialVariable: envKey || "",
      envAliases: envAliases || [],
      freeTierLabel: freeTierLabel || "",
      freeTierEligible: Boolean(freeTierEligible),
      setupUrl: setupUrl || "",
      isDefault: id === current,
      defaultModel: getConfiguredModelId(id),
      catalogMeta: getProviderCatalogMeta(id),
      lastTest: lastTests[id] || null,
    };
  });
}
