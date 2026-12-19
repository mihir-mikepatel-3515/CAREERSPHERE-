import "server-only";

import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerConfig } from "@/lib/supabase/server-config.mjs";

function requestIdentity(request, scope, userId) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
  return createHash("sha256").update(`${scope}:${ip}:${userId || ""}`).digest("hex");
}

/** Returns null when allowed, otherwise a 429 or setup 503 response. */
export async function enforceRateLimit(request, scope, { limit = 60, windowSeconds = 60, userId } = {}) {
  if (!getSupabaseServerConfig()) {
    return NextResponse.json(
      { success: false, message: "Request protection is not configured. Set the Supabase server-only key and apply the rate limit migration." },
      { status: 503 }
    );
  }
  // Let Next.js defer header-dependent routes to request time before catching RPC failures.
  const keyHash = requestIdentity(request, scope, userId);
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("consume_api_rate_limit", {
      p_key_hash: keyHash,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    const result = Array.isArray(data) ? data[0] : data;
    if (!result || typeof result.allowed !== "boolean") {
      throw new Error("The rate limit RPC returned an invalid result.");
    }
    if (result.allowed) return null;

    const retryAfter = Math.max(1, Math.ceil((new Date(result.reset_at).getTime() - Date.now()) / 1000));
    return NextResponse.json(
      { success: false, message: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  } catch (error) {
    console.error(`Supabase API rate limiter failed for ${scope}:`, error?.message || "unknown error");
    return NextResponse.json(
      { success: false, message: "Request protection is not configured. Apply the Supabase rate limit migration and set the server key." },
      { status: 503 }
    );
  }
}
