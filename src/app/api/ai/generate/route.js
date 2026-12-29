import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { AIServiceError } from "@/lib/server/ai/aiErrors";
import { generateAI } from "@/lib/server/ai/aiRouter";
import { getRequestSessionUser } from "@/lib/server/authStore";

const MAX_BODY_LENGTH = 32_000;

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  const rateLimited = await enforceRateLimit(request, "ai-generate", { userId: user?.id, limit: 20, windowSeconds: 3600 });
  if (rateLimited) return rateLimited;
  if (!user) {
    return NextResponse.json({ error: "Please sign in to use AI features." }, {
      status: 401,
    });
  }

  let input;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) {
      return NextResponse.json({ error: "The AI request is too large." }, {
        status: 413,
      });
    }
    input = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Please send a valid AI request." }, {
      status: 400,
    });
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return NextResponse.json({ error: "Please send a valid AI request." }, {
      status: 400,
    });
  }

  try {
    const result = await generateAI({
      signal: request.signal,
      userId: user.id,
      feature: input.feature,
      provider: typeof input.provider === "string" ? input.provider : "",
      model: typeof input.model === "string" ? input.model : "",
      system: typeof input.system === "string" ? input.system : "",
      messages: input.messages,
      responseFormat: input.responseFormat === "json" ? "json" : "",
      maxOutputTokens: input.maxOutputTokens,
    });

    return NextResponse.json({
      success: true,
      text: result.text,
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      usage: result.usage,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof AIServiceError
            ? error.message
            : "The AI service could not complete this request.",
      },
      { status: error instanceof AIServiceError ? error.status : 503 }
    );
  }
}
