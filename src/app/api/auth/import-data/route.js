import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";

const allowed = ["account", "masterProfile", "resumes", "coverLetters", "portfolios", "jobTracker", "savedJobs"];
const schema = z.object({ version: z.literal(1), exportedAt: z.string().datetime().optional(), sections: z.record(z.string(), z.unknown()).refine((sections) => Object.keys(sections).length > 0 && Object.keys(sections).every((key) => allowed.includes(key))) });
function stripSecrets(value) {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !/(password|session|secret|token|credential|authcookie)/i.test(key)).map(([key, item]) => [key, stripSecrets(item)]));
}
export async function POST(request) {
  if (!await getRequestSessionUser(request)) return jsonError("Please sign in first.", 401);
  const raw = await request.json().catch(() => null);
  if (Buffer.byteLength(JSON.stringify(raw ?? null)) > 5 * 1024 * 1024) return jsonError("Import file is too large.", 413);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return jsonError("Unsupported export schema or version.", 400);
  const sections = stripSecrets(parsed.data.sections);
  if (sections.account) sections.account = { name: String(sections.account.name || "").slice(0, 80), email: String(sections.account.email || "").slice(0, 254), mobile: String(sections.account.mobile || "").slice(0, 24) };
  return Response.json({ success: true, bundle: { version: 1, exportedAt: parsed.data.exportedAt || new Date().toISOString(), sections } });
}
