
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

export async function extractProfileFromText(description) {
  if (!description || !description.trim()) {
    throw new Error("Please enter your career information.");
  }

  const response = await fetch(EXTRACTION_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source: "AI_TEXT",
      description: description.trim(),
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

  return result.proposals;
}

/**
 * Send an uploaded CV to the backend document extraction API.
 *
 * The backend must validate the file, extract its text,
 * and return structured profile proposals.
 */

export async function extractProfileFromDocument(file) {
  if (!file) {
    throw new Error("Please select a document first.");
  }

  const formData = new FormData();

  formData.append("document", file);
  formData.append("source", "DOCUMENT_UPLOAD");

  const response = await fetch(EXTRACTION_API, {
    method: "POST",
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

  return result.proposals;
}
