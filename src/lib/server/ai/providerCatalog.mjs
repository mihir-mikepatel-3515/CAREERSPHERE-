export const AI_PROVIDERS = [
  {
    id: "ollama",
    name: "Ollama",
    description: "Local on-device AI server on this Mac.",
    envKey: "OLLAMA_BASE_URL",
    envAliases: ["OLLAMA_BASE_URL"],
    baseUrl: "http://127.0.0.1:11434",
    adapter: "local",
    freeTierLabel: "On this Mac ($0)",
    freeTierEligible: true,
    setupUrl: "https://ollama.com/download",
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
  {
    id: "openai",
    name: "OpenAI",
    description: "OpenAI Chat & Reasoning API (requires an OpenAI API key).",
    envKey: "OPENAI_API_KEY",
    envAliases: ["OPENAI_API_KEY"],
    baseUrl: "https://api.openai.com/v1",
    adapter: "openai",
    freeTierLabel: "Paid API",
    freeTierEligible: false,
    setupUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    description: "Anthropic Claude API — requires an Anthropic API key.",
    envKey: "ANTHROPIC_API_KEY",
    envAliases: ["ANTHROPIC_API_KEY"],
    baseUrl: "https://api.anthropic.com/v1",
    adapter: "anthropic",
    freeTierLabel: "Paid API",
    freeTierEligible: false,
    setupUrl: "https://platform.claude.com/",
  },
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
    id: "openrouter",
    name: "OpenRouter",
    description: "Unified router across open and commercial models.",
    envKey: "OPENROUTER_API_KEY",
    envAliases: ["OPENROUTER_API_KEY"],
    baseUrl: "https://openrouter.ai/api/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Free models only (when free-only)",
    freeTierEligible: true,
    setupUrl: "https://openrouter.ai/keys",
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
    id: "xai",
    name: "xAI Grok",
    description: "xAI Grok API (requires an xAI API key; separate from Groq).",
    envKey: "XAI_API_KEY",
    envAliases: ["XAI_API_KEY"],
    baseUrl: "https://api.x.ai/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Paid API",
    freeTierEligible: false,
    setupUrl: "https://console.x.ai/",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    description: "DeepSeek Chat & Reasoner API.",
    envKey: "DEEPSEEK_API_KEY",
    envAliases: ["DEEPSEEK_API_KEY"],
    baseUrl: "https://api.deepseek.com",
    adapter: "openai-compatible",
    freeTierLabel: "Paid API",
    freeTierEligible: false,
    setupUrl: "https://platform.deepseek.com/",
  },
  {
    id: "mistral",
    name: "Mistral AI",
    description: "Mistral La Plateforme API.",
    envKey: "MISTRAL_API_KEY",
    envAliases: ["MISTRAL_API_KEY"],
    baseUrl: "https://api.mistral.ai/v1",
    adapter: "openai-compatible",
    freeTierLabel: "Paid / Trial API",
    freeTierEligible: false,
    setupUrl: "https://console.mistral.ai/",
  },
];

export function getProviderConfig(providerId) {
  return AI_PROVIDERS.find((provider) => provider.id === providerId) || null;
}

export function getProviderCredentialInfo(providerId, localDevelopment = false) {
  const provider = getProviderConfig(providerId);
  if (!provider) {
    return { hasCredential: false, activeEnvKey: "", aliasDetected: false, conflictingConfig: false };
  }
  if (provider.id === "rules") {
    return { hasCredential: true, activeEnvKey: "", aliasDetected: false, conflictingConfig: false };
  }
  if (provider.id === "ollama") {
    const configuredUrl = process.env.OLLAMA_BASE_URL?.trim() || "";
    return {
      hasCredential: localDevelopment,
      activeEnvKey: configuredUrl ? "OLLAMA_BASE_URL" : "OLLAMA_BASE_URL (default)",
      aliasDetected: false,
      conflictingConfig: false,
    };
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
