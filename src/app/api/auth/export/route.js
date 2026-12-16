import { NextResponse } from "next/server";
import {
  getRequestSessionUser,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return jsonError("Please sign in first.", 401);
  }

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    source: "CareerSphere Server Account Record",
    account: sanitizeServerUser(user),
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="careersphere-account.json"',
    },
  });
}
