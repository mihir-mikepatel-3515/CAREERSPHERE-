import { NextResponse } from "next/server";
import {
  getRequestSessionUser,
  jsonError,
  sanitizeServerUser,
} from "@/lib/server/authStore";

/**
 * Legacy sync endpoint hardened: only returns the already-authenticated server
 * session user and never mints unauthenticated cookies from client payloads.
 */
export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return jsonError("Authentication required.", 401);
  }

  return NextResponse.json({
    success: true,
    user: sanitizeServerUser(user),
  });
}
