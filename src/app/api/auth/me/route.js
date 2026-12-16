import { NextResponse } from "next/server";
import {
  getRequestSessionUser,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  return NextResponse.json({
    success: true,
    user: sanitizeServerUser(user),
  });
}
