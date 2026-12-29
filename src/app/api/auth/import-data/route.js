import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { normalizeImportBundle } from "@/lib/server/data-transfer-core.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
export async function POST(request) {
  const user = await getRequestSessionUser(request);
  const rateLimited = await enforceRateLimit(request, "auth-import", { userId: user?.id, limit: 10, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  if (!user) return jsonError("Please sign in first.", 401);
  const raw = await request.json().catch(() => null);
  if (Buffer.byteLength(JSON.stringify(raw ?? null)) > 5 * 1024 * 1024) return jsonError("Import file is too large.", 413);
  const result = normalizeImportBundle(raw);
  if (!result.success) return jsonError(result.message, 400);
  return Response.json(result);
}
