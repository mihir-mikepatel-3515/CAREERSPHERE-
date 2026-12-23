
const EXTRACTION_API = "/api/profile/extract";

/**
 * Send career description to the backend AI extraction API.
 *
 * Expected backend response:
 * {
 *   success: true,
 *   proposals: [
 *     {
 *       field: "headline",
 *       fieldLabel: "Professional Headline",
 *       action: "UPDATE",
 *       path: "personalInfo.headline",
 *       oldValue: "...",
 *       proposedValue: "...",
 *       explanation: "..."
 *     }
 *   ]
 * }
 */

export async function extractProfileFromText(description, aiSelection = {}, signal) {
  if (!description || !description.trim()) {
    throw new Error("Please enter your career information.");
  }

  const response = await fetch(EXTRACTION_API, {
    method: "POST", signal,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source: "AI_TEXT",
      description: description.trim(),
      provider: aiSelection.provider || "",
      model: aiSelection.model || "",
    }),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to analyze career information."
    );
  }

  if (!result.success || !Array.isArray(result.proposals)) {
    throw new Error("The extraction service returned an invalid response.");
  }

  return {
    proposals: result.proposals,
    provider: result.provider || "",
    model: result.model || "",
    fallbackUsed: Boolean(result.fallbackUsed),
    requestedProvider: result.requestedProvider || "",
    fallbackReason: result.fallbackReason || "",
  };
}

/**
 * Send an uploaded CV to the backend document extraction API.
 *
 * The backend must validate the file, extract its text,
 * and return structured profile proposals.
 */

export async function extractProfileFromDocument(file, aiSelection = {}, signal) {
  if (!file) {
    throw new Error("Please select a document first.");
  }

  const formData = new FormData();

  formData.append("document", file);
  formData.append("source", "DOCUMENT_UPLOAD");
  if (aiSelection.provider) formData.append("provider", aiSelection.provider);
  if (aiSelection.model) formData.append("model", aiSelection.model);

  const response = await fetch(EXTRACTION_API, {
    method: "POST", signal,
    body: formData,
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to extract information from this document."
    );
  }

  if (!result.success || !Array.isArray(result.proposals)) {
    throw new Error("The extraction service returned an invalid response.");
  }

  return {
    proposals: result.proposals,
    provider: result.provider || "",
    model: result.model || "",
    fallbackUsed: Boolean(result.fallbackUsed),
    requestedProvider: result.requestedProvider || "",
    fallbackReason: result.fallbackReason || "",
  };
}
