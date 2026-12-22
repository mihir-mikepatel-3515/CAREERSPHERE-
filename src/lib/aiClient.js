export async function generateCareerSphereAI(options) {
  const controller = new AbortController();
  const signal = options.signal ? AbortSignal.any([controller.signal,options.signal]) : controller.signal;
  const notify = message => window.dispatchEvent(new CustomEvent("career-generation",{
    detail:{controller,message},
  }));
  notify("");
  try {
    const result = await generate({...options, signal});
    notify(result.provider === "rules"
      ? (result.fallbackUsed ? "AI unavailable · Local template used (no AI)" : "Local template · No AI")
      : "On-device AI · Review before using");
    return result;
  } catch(error) {
    notify(signal.aborted?"Cancelled":"Generation failed · Please retry");
    if(signal.aborted) throw new Error("Generation cancelled.");
    throw error;
  }
}

async function generate({
  feature,
  selection = {},
  system,
  messages,
  responseFormat = "",
  maxOutputTokens,
  signal,
}) {
  const response = await fetch("/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      feature,
      provider: selection.provider || "",
      model: selection.model || "",
      system,
      messages,
      responseFormat,
      maxOutputTokens,
    }),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "The AI service could not complete this request.");
  }
  if (!result.success || typeof result.text !== "string" || !result.text.trim()) {
    throw new Error("The AI service returned an empty or invalid response.");
  }

  return result;
}
