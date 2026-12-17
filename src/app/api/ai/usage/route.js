import { NextResponse } from "next/server";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { getAIUsageSummary } from "@/lib/server/ai/usageTracker";

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { error: "Administrator access is required." },
      { status: user ? 403 : 401 }
    );
  }

  return NextResponse.json(getAIUsageSummary());
}
