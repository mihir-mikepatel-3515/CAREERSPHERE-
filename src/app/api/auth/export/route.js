import { NextResponse } from "next/server";
import {
  getRequestSessionUser,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";
import { createAccountExportPayload } from "@/lib/server/data-transfer-core.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";

export async function GET(request) {
  const rateLimited = await enforceRateLimit(request, "auth-export", { limit: 5, windowSeconds: 86400 });
  if (rateLimited) return rateLimited;
  const user = await getRequestSessionUser(request);
  if (!user) {
    return jsonError("Please sign in first.", 401);
  }

  const exportPayload = createAccountExportPayload(user, sanitizeServerUser);

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="careersphere-account.json"',
    },
  });
}
