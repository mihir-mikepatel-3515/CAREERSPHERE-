export const AI_PROVIDERS = [
  {
    id: "openai",
    name: "OpenAI",
    envKey: "OPENAI_API_KEY",
    baseUrl: "https://api.openai.com/v1",
    adapter: "openai",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    envKey: "ANTHROPIC_API_KEY",
    baseUrl: "https://api.anthropic.com/v1",
    adapter: "anthropic",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    envKey: "GEMINI_API_KEY",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    adapter: "gemini",
    freeTierLabel: "Free tier (model-dependent)",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    envKey: "OPENROUTER_API_KEY",
    baseUrl: "https://openrouter.ai/api/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Free models only",
  },
  {
    id: "groq",
    name: "Groq",
    envKey: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Free plan (rate-limited)",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    envKey: "DEEPSEEK_API_KEY",
    baseUrl: "https://api.deepseek.com",
    adapter: "openai-compatible",
  },
  {
    id: "mistral",
    name: "Mistral",
    envKey: "MISTRAL_API_KEY",
    baseUrl: "https://api.mistral.ai/v1",
    adapter: "openai-compatible",
  },
];

export function getProviderConfig(providerId) {
  return AI_PROVIDERS.find((provider) => provider.id === providerId) || null;
}

export function getProviderApiKey(providerId) {
  const provider = getProviderConfig(providerId);
  return provider ? process.env[provider.envKey] || "" : "";
}

function featureKey(feature, suffix) {
  const normalized = String(feature || "")
    .trim()
    .replace(/[^a-z0-9]+/gi, "_")
    .toUpperCase();
  return normalized ? `AI_${normalized}_${suffix}` : "";
}

export function getDefaultProviderId(feature = "") {
  const featureDefault = featureKey(feature, "PROVIDER");
  const featureChoice = featureDefault ? process.env[featureDefault] : "";
  const globalChoice = process.env.AI_DEFAULT_PROVIDER;
  const explicitChoice = featureChoice || globalChoice;

  if (explicitChoice) {
    const provider = getProviderConfig(String(explicitChoice).trim().toLowerCase());
    return provider && getProviderApiKey(provider.id) ? provider.id : "";
  }

  return AI_PROVIDERS.find((item) => getProviderApiKey(item.id))?.id || "";
}

export function getConfiguredProviderStatuses(lastTests = {}) {
  const defaultProvider = getDefaultProviderId();

  return AI_PROVIDERS.map(({ id, name, envKey, freeTierLabel }) => ({
    id,
    name,
    configured: Boolean(getProviderApiKey(id)),
    credentialVariable: envKey,
    freeTierLabel: freeTierLabel || "",
    isDefault: id === defaultProvider,
    lastTest: lastTests[id] || null,
  }));
}

export function getConfiguredModelId(providerId, feature = "") {
  const featureProvider = featureKey(feature, "PROVIDER");
  const featureModel = featureKey(feature, "MODEL");
  const featureDefaultProvider =
    featureProvider && process.env[featureProvider]
      ? String(process.env[featureProvider]).trim().toLowerCase()
      : "";
  const modelForFeature =
    featureModel && process.env[featureModel]
      ? String(process.env[featureModel]).trim()
      : "";
  const providerModel =
    providerId === "gemini" ? process.env.GEMINI_MODEL : "";
  const defaultModel = String(process.env.AI_DEFAULT_MODEL || "").trim();

  const isFeatureDefault =
    featureDefaultProvider === providerId ||
    (!featureDefaultProvider && providerId === getDefaultProviderId(feature));
  if (isFeatureDefault && modelForFeature) {
    return modelForFeature;
  }
  if (providerModel) return providerModel.trim();
  if (
    !featureDefaultProvider &&
    !modelForFeature &&
    providerId === getDefaultProviderId() &&
    defaultModel
  ) {
    return defaultModel;
  }
  return "";
}
