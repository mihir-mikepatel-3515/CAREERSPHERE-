export async function generateCareerSphereAI({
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
