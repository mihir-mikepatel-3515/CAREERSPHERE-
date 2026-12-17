import { z } from "zod";

const allowedSections = ["account", "masterProfile", "resumes", "coverLetters", "portfolios", "jobTracker", "savedJobs"];
const importSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string().datetime().optional(),
  sections: z.record(z.string(), z.unknown()).refine((sections) => Object.keys(sections).length > 0 && Object.keys(sections).every((key) => allowedSections.includes(key))),
});

export function stripExportSecrets(value) {
  if (Array.isArray(value)) return value.map(stripExportSecrets);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !/(password|session|secret|token|credential|authcookie|api.?key)/i.test(key))
    .map(([key, item]) => [key, stripExportSecrets(item)]));
}

export function normalizeImportBundle(raw) {
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success) return { success: false, message: "Unsupported export schema or version." };
  const sections = stripExportSecrets(parsed.data.sections);
  if (sections.account) {
    sections.account = {
      name: String(sections.account.name || "").slice(0, 80),
      email: String(sections.account.email || "").slice(0, 254),
      mobile: String(sections.account.mobile || "").slice(0, 24),
    };
  }
  return {
    success: true,
    bundle: {
      version: 1,
      exportedAt: parsed.data.exportedAt || new Date().toISOString(),
      sections,
    },
  };
}

export function createAccountExportPayload(user, sanitizeUser, exportedAt = new Date()) {
  return {
    exportedAt: exportedAt.toISOString(),
    source: "CareerSphere Server Account Record",
    account: sanitizeUser(user),
  };
}
