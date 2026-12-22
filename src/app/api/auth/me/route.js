import { NextResponse } from "next/server";
import {
  getAdminSessionUser,
  getRequestSessionUser,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";

export async function GET(request) {
  const scope = new URL(request.url).searchParams.get("scope");
  const user = scope === "admin"
    ? await getAdminSessionUser(request)
    : await getRequestSessionUser(request);

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  return NextResponse.json({
    success: true,
    user: sanitizeServerUser(user),
  });
}
