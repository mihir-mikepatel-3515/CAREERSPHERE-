export const AI_PROVIDERS = [
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Google Gemini Developer API (requires a Gemini API key).",
    envKey: "GEMINI_API_KEY",
    envAliases: ["GEMINI_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"],
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    adapter: "gemini",
    freeTierLabel: "Free tier (model-dependent)",
    freeTierEligible: true,
    setupUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "groq",
    name: "Groq",
    description: "Ultra-fast LPU inference for open-weight models.",
    envKey: "GROQ_API_KEY",
    envAliases: ["GROQ_API_KEY"],
    baseUrl: "https://api.groq.com/openai/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Free tier (rate-limited)",
    freeTierEligible: true,
    setupUrl: "https://console.groq.com/keys",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "Unified router across free open-weight models.",
    envKey: "OPENROUTER_API_KEY",
    envAliases: ["OPENROUTER_API_KEY"],
    baseUrl: "https://openrouter.ai/api/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Free models only (when free-only)",
    freeTierEligible: true,
    setupUrl: "https://openrouter.ai/keys",
  },
  {
    id: "rules",
    name: "Templates & Rules",
    description: "Offline / No AI API Required — deterministic formatting & rule-based fallback.",
    envKey: "",
    envAliases: [],
    adapter: "rules",
    freeTierLabel: "Offline / No AI",
    freeTierEligible: true,
    setupUrl: "",
  },
];

export function getProviderConfig(providerId) {
  return AI_PROVIDERS.find((provider) => provider.id === providerId) || null;
}

export function getProviderCredentialInfo(providerId) {
  const provider = getProviderConfig(providerId);
  if (!provider) {
    return { hasCredential: false, activeEnvKey: "", aliasDetected: false, conflictingConfig: false };
  }
  if (provider.id === "rules") {
    return { hasCredential: true, activeEnvKey: "", aliasDetected: false, conflictingConfig: false };
  }
  const aliases = provider.envAliases?.length ? provider.envAliases : provider.envKey ? [provider.envKey] : [];
  const populated = aliases.filter((k) => Boolean(process.env[k]?.trim()));
  const activeEnvKey = populated[0] || "";
  const aliasDetected = Boolean(activeEnvKey && activeEnvKey !== provider.envKey);
  const conflictingConfig = populated.length > 1 && process.env[populated[0]]?.trim() !== process.env[populated[1]]?.trim();
  return {
    hasCredential: populated.length > 0,
    activeEnvKey,
    aliasDetected,
    conflictingConfig,
  };
}

export function getProviderApiKey(providerId) {
  const provider = getProviderConfig(providerId);
  if (!provider) return "";
  const aliases = provider.envAliases?.length ? provider.envAliases : provider.envKey ? [provider.envKey] : [];
  for (const keyName of aliases) {
    const val = process.env[keyName]?.trim();
    if (val) return val;
  }
  return "";
}
