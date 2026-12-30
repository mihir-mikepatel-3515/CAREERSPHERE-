// A service offering a free tier does not identify the billing tier of a key.
export function permitsGeneration(provider, model, settings, env=process.env) {
  if (settings.disabledProviders?.includes(provider)) return false;
  if (provider==="rules") return true;
  if (provider==="ollama") return false;
  if (settings.routingMode==="local") return false;
  if (provider==="openrouter") return model==="openrouter/free" || /^[\w./-]+:free$/.test(model);
  if (provider==="groq" || provider==="gemini") {
    const verified=env.CAREERSPHERE_VERIFIED_FREE_ACCOUNTS?.split(",").map(id=>id.trim()) || [];
    return verified.includes(provider);
  }
  return false;
}

export const freeTextModels = {
  gemini: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
  groq: ["openai/gpt-oss-120b"],
};

export function paidEnabled() {
  return false;
}

export function eligibleModel(provider, model, settings, env = process.env) {
  if (!model?.id || model.compatible === false || model.textGeneration === false) return false;
  if (!permitsGeneration(provider, model.id, settings, env)) return false;
  if (provider === "openrouter" && model.free === false) return false;
  if (freeTextModels[provider]) return freeTextModels[provider].includes(model.id);
  return true;
}

export function automaticModel(provider, models, settings, env = process.env) {
  const candidates = models.filter(m => eligibleModel(provider, m, settings, env) &&
    !/(?:preview|experimental|deprecated|prompt-guard|safeguard|:latest|[-.]exp(?:-|$))/i.test(m.id));
  const preferred = provider === "openrouter" ? ["openrouter/free"] : freeTextModels[provider] || [];
  return preferred.find(id => candidates.some(m => m.id === id)) || candidates[0]?.id;
}

const inactive = ["ollama","openai","anthropic","xai","deepseek","mistral"];
export function freePolicy(settings) {
  return {
    ...settings, freeOnly:true, allowPaid:false, enabled:false,
    disabledProviders:[...new Set([...(settings.disabledProviders || []), ...inactive])],
  };
}

export function providerRoute(feature, requested, settings) {
  if (requested === "rules" || settings.routingMode === "local") return ["rules"];
  const primary = ["profile-extract","job-match","ats"].includes(feature) ? "gemini" : "groq";
  const preference = ["preferred","strict"].includes(settings.routingMode) ? settings.preferred : "";
  const choice = requested && requested !== "auto" ? requested : preference;
  if (choice === "rules") return ["rules"];
  const first = ["gemini","groq"].includes(choice) ? choice : primary;
  return settings.fallback && settings.routingMode !== "strict" && first !== "openrouter"
    ? [first,"openrouter"] : [first];
}
