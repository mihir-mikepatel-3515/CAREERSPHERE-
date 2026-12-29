const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL_MONTHS = {
  january: "Jan", february: "Feb", march: "Mar", april: "Apr", may: "May", june: "Jun",
  july: "Jul", august: "Aug", september: "Sep", sept: "Sep", october: "Oct", november: "Nov", december: "Dec",
};

/**
 * Remove extraction artifacts like "completed", "complete in", "graduated in" from text/dates.
 */
export function cleanExtractionArtifacts(value) {
  return String(value || "")
    .replace(/\b(?:completed|complete|graduated|finished|passing)\s+(?:in|on|at|year)?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Normalize dates to "Jan 2023" / "Present" / "2023" format.
 */
export function formatResumeDate(value, format = "Short") {
  if (!value) return "";
  const raw = cleanExtractionArtifacts(value);
  if (!raw) return "";
  if (/^(?:present|current|now|till\s*date|ongoing)$/i.test(raw)) return "Present";
  if (format === "Original") return raw;

  // YYYY-MM or YYYY-MM-DD
  const iso = raw.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  if (iso) {
    const year = iso[1];
    const monthIdx = Number(iso[2]) - 1;
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${MONTHS[monthIdx]} ${year}`;
    }
    return year;
  }

  // "January 2023" or "Sept 2023"
  const monthWord = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthWord) {
    const m = FULL_MONTHS[monthWord[1].toLowerCase()];
    if (m) return `${m} ${monthWord[2]}`;
  }

  return raw;
}

/**
 * Capitalize company, institution, and project names if they are all-lowercase
 * or awkwardly cased, while preserving intentional acronyms (GTU, IBM) and camelCase (Next.js).
 */
export function capitalizeEntity(value) {
  const text = cleanExtractionArtifacts(value);
  if (!text) return "";
  return text
    .split(/\s+/)
    .map((word, idx) => {
      if (!word) return word;
      // Preserve acronyms (2-5 uppercase letters) or mixed-case brand names (e.g. iOS, Next.js, GitHub)
      if (/^[A-Z0-9&./-]{2,6}$/.test(word) || /[a-z][A-Z]/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && /^(of|and|for|in|at|the|on|to|with)$/.test(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Convert raw responsibility/achievement text into clean bullet lines,
 * splitting comma-separated or semicolon-separated clauses when appropriate.
 */
export function normalizeBulletLines(raw) {
  const text = String(raw || "").trim();
  if (!text) return [];
  const initialLines = text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*[•\-–*]\s*/, "").trim())
    .filter(Boolean);

  const result = [];
  for (const line of initialLines) {
    // Split semicolon-separated items
    if (line.includes(";") && !/^https?:/i.test(line)) {
      const parts = line.split(/\s*;\s*/).map((s) => s.trim()).filter(Boolean);
      if (parts.length > 1) {
        result.push(...parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)));
        continue;
      }
    }
    // Split comma-separated responsibility clauses when there are 2+ substantial clauses
    const commaParts = line.split(/,\s+(?=[A-Za-z])/).map((s) => s.trim()).filter(Boolean);
    const looksLikeClauseList =
      commaParts.length >= 2 &&
      commaParts.every((p) => p.split(/\s+/).length >= 3) &&
      commaParts.some((p) => p.length >= 16);
    if (looksLikeClauseList) {
      result.push(...commaParts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)));
    } else {
      result.push(line.charAt(0).toUpperCase() + line.slice(1));
    }
  }
  return result;
}
