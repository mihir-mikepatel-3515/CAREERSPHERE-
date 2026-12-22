import { policy, localDevelopment } from "./localPolicy";
export const AI_PROVIDERS = [
  { id:"ollama", name:"Ollama · local AI", adapter:"local", freeTierLabel:"On this Mac" },
  { id:"rules", name:"Templates & rules", adapter:"rules", freeTierLabel:"No AI" },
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
  return provider?.envKey ? process.env[provider.envKey]?.trim() || "" : "";
}

// Only on-device models and deterministic templates have an enforceable zero-cost guarantee.
// A server credential alone never authorizes sharing candidate data.
export function isAvailable(id) {
  return id==="rules" || (id==="ollama" && localDevelopment && policy().enabled);
}

export function getDefaultProviderId() {
  const settings=policy();
  return settings.enabled ? settings.preferred : "rules";
}

export function getConfiguredProviderStatuses(lastTests = {}) {
  const current=getDefaultProviderId();
  return AI_PROVIDERS.map(({id,name,envKey,freeTierLabel})=>({
    id,name,configured:isAvailable(id),hasCredential:Boolean(getProviderApiKey(id)),
    credentialVariable:envKey || "",freeTierLabel:freeTierLabel || "",
    isDefault:id===current,lastTest:lastTests[id] || null,
  }));
}

export function getConfiguredModelId(id) {
  return id==="ollama" ? policy().model : id==="rules" ? "templates" : "";
}
