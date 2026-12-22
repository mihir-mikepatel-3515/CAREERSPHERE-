import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminSessionUser, getRequestSessionUser } from "@/lib/server/authStore";
import { getAIUsageSummary } from "@/lib/server/ai/usageTracker";

export async function GET(request) {
  const rateLimited = await enforceRateLimit(request, "ai-usage", { limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const user = (await getAdminSessionUser(request)) || (await getRequestSessionUser(request));
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { error: "Administrator access is required." },
      { status: user ? 403 : 401 }
    );
  }

  return NextResponse.json(getAIUsageSummary());
}
