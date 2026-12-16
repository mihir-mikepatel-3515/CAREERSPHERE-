/**
 * Utilities for cleaning raw HTML fragments returned by third-party job APIs
 * into readable plain text and structured bullet points.
 */

const NAMED_ENTITIES = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&ndash;": "-",
  "&mdash;": "—",
  "&rsquo;": "'",
  "&lsquo;": "'",
  "&rdquo;": '"',
  "&ldquo;": '"',
  "&bull;": "•",
  "&middot;": "·",
  "&hellip;": "...",
};

/**
 * Decode common HTML entities (named, decimal, and hex) safely without DOM.
 */
export function decodeHtmlEntities(input) {
  if (typeof input !== "string" || !input) return "";
  return input
    .replace(
      /&(nbsp|amp|lt|gt|quot|apos|ndash|mdash|rsquo|lsquo|rdquo|ldquo|bull|middot|hellip|#39);/gi,
      (match) => NAMED_ENTITIES[match.toLowerCase()] ?? " "
    )
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number.parseInt(code, 10);
      return Number.isFinite(num) && num > 0 && num < 65535
        ? String.fromCharCode(num)
        : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const num = Number.parseInt(hex, 16);
      return Number.isFinite(num) && num > 0 && num < 65535
        ? String.fromCharCode(num)
        : " ";
    });
}

/**
 * Convert HTML markup (e.g. from Jobicy / external job feeds) into clean,
 * readable plain text with normalized line breaks and whitespace.
 */
export function stripHtml(input, { preserveParagraphs = true } = {}) {
  if (input === null || input === undefined) return "";
  let text = String(input);
  if (!text.trim()) return "";

  // Decode twice in case upstream feeds double-escaped HTML like &lt;p&gt;
  text = decodeHtmlEntities(text);

  text = text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, preserveParagraphs ? "\n" : " ")
    .replace(/<\/(p|div|section|article|h[1-6]|tr)>/gi, preserveParagraphs ? "\n\n" : " ")
    .replace(/<li\b[^>]*>/gi, preserveParagraphs ? "\n• " : " ")
    .replace(/<\/(ul|ol|li)>/gi, preserveParagraphs ? "\n" : " ")
    .replace(/<[^>]+>/g, " ");

  text = decodeHtmlEntities(text);

  if (!preserveParagraphs) {
    return text.replace(/\s+/g, " ").trim();
  }

  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extract clean bullet items from an HTML string (preferring <li> items, then
 * newline-delimited points, or falling back to well-formed sentences).
 */
export function htmlToBulletList(input, { maxItems = 10, keywords = null } = {}) {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input
      .map((item) => stripHtml(item, { preserveParagraphs: false }))
      .filter((line) => line.length >= 6)
      .slice(0, maxItems);
  }

  const raw = decodeHtmlEntities(String(input));
  const liMatches = [...raw.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
    .map((m) => stripHtml(m[1], { preserveParagraphs: false }))
    .filter((line) => line.length >= 8);

  let items = liMatches;

  if (!items.length) {
    const plain = stripHtml(raw, { preserveParagraphs: true });
    items = plain
      .split(/\n+/)
      .map((line) => line.replace(/^[•\-–—*]+\s*/, "").trim())
      .filter((line) => line.length >= 12 && !/:$/.test(line));
  }

  if (Array.isArray(keywords) && keywords.length) {
    const filtered = items.filter((item) => {
      const lower = item.toLowerCase();
      return keywords.some((kw) => lower.includes(kw));
    });
    if (filtered.length >= 2) {
      return filtered.slice(0, maxItems);
    }
  }

  return items.slice(0, maxItems);
}

/**
 * Extract requirements & responsibilities cleanly from raw job description HTML/text.
 */
export function extractJobSectionsFromDescription(rawDescription, existingResponsibilities = [], existingRequirements = []) {
  const cleanDescription = stripHtml(rawDescription || "", { preserveParagraphs: true });

  const responsibilities = Array.isArray(existingResponsibilities) && existingResponsibilities.length
    ? existingResponsibilities.map((r) => stripHtml(r, { preserveParagraphs: false })).filter(Boolean)
    : htmlToBulletList(rawDescription, {
        maxItems: 6,
        keywords: ["build", "design", "develop", "lead", "collaborate", "manage", "deliver", "maintain", "own", "work with", "create", "implement", "support"],
      });

  const requirements = Array.isArray(existingRequirements) && existingRequirements.length
    ? existingRequirements.map((r) => stripHtml(r, { preserveParagraphs: false })).filter(Boolean)
    : htmlToBulletList(rawDescription, {
        maxItems: 6,
        keywords: ["experience", "year", "degree", "skill", "proficiency", "knowledge", "familiar", "strong", "ability", "required", "must", "bachelor", "proven"],
      });

  return {
    description: cleanDescription,
    responsibilities,
    requirements,
  };
}

/**
 * Normalize and sanitize any job record (live API, demo, or saved) so zero
 * raw HTML tags ever render across cards, details, saved jobs, or resume tailor.
 */
export function sanitizeJobRecord(job) {
  if (!job || typeof job !== "object") return null;
  const parsed = extractJobSectionsFromDescription(
    job.description || job.summary || "",
    job.responsibilities,
    job.requirements || job.qualifications
  );
  return {
    ...job,
    title: stripHtml(job.title || "Job opportunity", { preserveParagraphs: false }),
    company: stripHtml(job.company || "Company not listed", { preserveParagraphs: false }),
    location: stripHtml(job.location || "Location not specified", { preserveParagraphs: false }),
    category: stripHtml(job.category || "Other", { preserveParagraphs: false }),
    employmentType: stripHtml(job.employmentType || "Not specified", { preserveParagraphs: false }),
    workMode: stripHtml(job.workMode || "", { preserveParagraphs: false }),
    experience: stripHtml(job.experience || "Not specified", { preserveParagraphs: false }),
    salary: stripHtml(job.salary || "Salary not specified", { preserveParagraphs: false }),
    skills: Array.isArray(job.skills)
      ? job.skills.map((s) => stripHtml(s, { preserveParagraphs: false })).filter(Boolean)
      : [],
    description: parsed.description,
    responsibilities: parsed.responsibilities,
    requirements: parsed.requirements,
  };
}

export function cacheJobForSession(job) {
  if (typeof window === "undefined" || !job?.id) return;
  try {
    const clean = sanitizeJobRecord(job);
    window.sessionStorage.setItem(`careersphere-job-cache:${clean.id}`, JSON.stringify(clean));
  } catch {
    // Ignore storage quota issues.
  }
}

export function readCachedJobFromSession(jobId) {
  if (typeof window === "undefined" || !jobId) return null;
  try {
    const raw = window.sessionStorage.getItem(`careersphere-job-cache:${jobId}`);
    return raw ? sanitizeJobRecord(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
