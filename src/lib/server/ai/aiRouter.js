import { createHash } from "node:crypto";
import { validatedOutput, parseProposals } from "./validatedOutput.mjs";
import { AIServiceError, normalizeAIError } from "./aiErrors";
import { getProviderApiKey, isAvailable } from "./providerConfig";
import { policy } from "./localPolicy";
import { resolveProviderModel } from "./modelRegistry";
import { generateWithProvider } from "./providerRegistry";
import { enforceAIRateLimit, validateAIRequest } from "./requestValidator";
import { recordAIUsage } from "./usageTracker";
import { offline, stripSecrets, validateGenerated } from "./offline.mjs";
import { extractFacts } from "./profileFacts.mjs";
import { providerRoute } from "./costGuard.mjs";

function cancelled(signal) {
  if (signal?.aborted)
    throw new AIServiceError("Cancelled.", { code: "cancelled", status: 499 });
}

function splitIntoChunks(text, maxChars = 18000) {
  if (!text || text.length <= maxChars) return [text];
  const chunks = [];
  let remaining = text;
  while (remaining.length > maxChars) {
    let splitAt = remaining.lastIndexOf("\n", maxChars);
    if (splitAt < maxChars * 0.5) splitAt = remaining.lastIndexOf(" ", maxChars);
    if (splitAt < maxChars * 0.5) splitAt = maxChars;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

const cooldowns = new Map();

const extractions = new Map();
export async function generateAI(input) {
  if (input.feature!=="profile-extract" || !input.userId) return runAI(input);
  const fingerprint = createHash("sha256").update(JSON.stringify([
    input.userId,input.provider,input.model,input.system,input.messages,input.parts
  ])).digest("hex");
  if (extractions.has(fingerprint)) return extractions.get(fingerprint);
  const job = runAI(input).finally(()=>extractions.delete(fingerprint));
  extractions.set(fingerprint,job);
  return job;
}

async function runAI(input) {
  let lastFailure;
  enforceAIRateLimit(input.userId);
  validateAIRequest(input);
  cancelled(input.signal);
  if (input.parts?.some((part) => part.inlineData))
    throw new AIServiceError(
      "Paste text from this document to continue privately.",
      { code: "unsupported_input", status: 400 },
    );
  const request = {
    ...input,
    system: stripSecrets(input.system),
    messages: input.messages.map(({ role, content }) => ({
      role,
      content: stripSecrets(content),
    })),
  };
  const repair = {remaining:1};
  const settings = policy();
  const pool = providerRoute(request.feature, request.provider, settings);
  const [chosen] = pool;
  const requestedProvider = chosen;
  const profileText =
    request.feature === "profile-extract"
      ? request.messages.at(-1).content
      : "";
  const usage = { userId: request.userId, feature: request.feature };
  const started = Date.now();
  let reason = chosen === "rules" ? "" : "not_configured";

  if (chosen !== "rules") {
    const candidates = [...new Set(pool)].filter(id => isAvailable(id) && Boolean(getProviderApiKey(id)));

    for (const candidate of candidates) {
      cancelled(request.signal);
      const cooldown = cooldowns.get(candidate);
      if (cooldown?.until > Date.now()) {
        lastFailure = Object.assign(new AIServiceError(cooldown.message,cooldown),{retryAfter:Math.ceil((cooldown.until-Date.now())/1000)});
        reason = lastFailure.code;
        continue;
      }
      cooldowns.delete(candidate);
      const attemptStart = Date.now();
      let model = "auto";
      try {
        const selected = candidate === request.provider ? request.model : "";
        model = await resolveProviderModel(candidate, selected, request.feature);
        const deadline = AbortSignal.timeout(candidate === "openrouter" ? 12000 : profileText ? 30000 : 20000);
        const signal = request.signal ? AbortSignal.any([request.signal, deadline]) : deadline;
        if (request.feature === "profile-extract") {
          const chunks = splitIntoChunks(profileText, 18000);
          const mergedProposals = [];
          const seenKeys = new Set();
          let totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

          for (const chunk of chunks) {
            cancelled(request.signal);
            const response = await validatedOutput(options => generateWithProvider(candidate, options), {
              ...request,
              messages: [{ role: "user", content: chunk }],
              model,
              maxOutputTokens: Math.max(Number(request.maxOutputTokens) || 2048, 2048),
              responseFormat: "json",
              signal,
            }, parseProposals, repair);
            const list = response.text;
            for (const item of list) {
              const key = `${item?.path || ""}:${JSON.stringify(item?.proposedValue || "")}`.toLowerCase();
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                mergedProposals.push(item);
              }
            }
            if (response.usage) {
              totalUsage.promptTokens += Number(response.usage.promptTokens || 0);
              totalUsage.completionTokens += Number(response.usage.completionTokens || 0);
              totalUsage.totalTokens += Number(response.usage.totalTokens || 0);
            }
          }

          recordAIUsage({
            ...usage,
            provider: candidate,
            model,
            status: "success",
            ...totalUsage,
            durationMs: Date.now() - attemptStart,
          });
          return {
            text: JSON.stringify({ proposals: mergedProposals }),
            provider: candidate,
            model,
            fallbackUsed: candidate !== chosen,
            requestedProvider,
            fallbackReason: candidate !== chosen ? reason : "",
          };
        }

        const options = {
          ...request, model, signal,
          maxOutputTokens: Math.max(1, Math.min(Number(request.maxOutputTokens) || 700, 2048)),
        };
        const validate = raw => request.outputSchema
          ? JSON.stringify(request.outputSchema.parse(JSON.parse(raw)))
          : validateGenerated(request, raw);
        const response = request.responseFormat === "json"
          ? await validatedOutput(opts => generateWithProvider(candidate, opts), options, validate, repair)
          : await generateWithProvider(candidate, options);
        const text = request.responseFormat === "json" ? response.text : validate(response.text);
        recordAIUsage({
          ...usage,
          provider: candidate,
          model,
          status: "success",
          ...response.usage,
          durationMs: Date.now() - attemptStart,
        });
        return {
          ...response,
          text,
          provider: candidate,
          model,
          fallbackUsed: candidate !== chosen,
          requestedProvider,
          fallbackReason: candidate !== chosen ? reason : "",
        };
      } catch (error) {
        cancelled(request.signal);
        if (error instanceof AIServiceError) {
          lastFailure = error;
          if (error.retryAfter) cooldowns.set(candidate,{until:Date.now()+1000*error.retryAfter,
            code:error.code,status:error.status,message:error.message});
        }
        reason = error instanceof SyntaxError || error.name === "ZodError" ? "malformed_response" : error instanceof AIServiceError ? error.code : normalizeAIError(error).code || "provider_failed";
        recordAIUsage({
          ...usage,
          provider: candidate,
          model,
          status: "error",
          errorCategory: reason,
          httpStatus: error.providerStatus,
          durationMs: Date.now() - attemptStart,
        });
      }
    }
  }

  cancelled(request.signal);
  if (request.requireCloud || !isAvailable("rules") || (chosen!=="rules" && (!settings.fallback || settings.routingMode==="strict"))) {
    if (lastFailure) throw lastFailure;
    throw new AIServiceError("The selected provider could not respond. Check provider settings or retry.", {code:reason||"provider_failed",status:503});
  }
  const text = profileText
    ? JSON.stringify(extractFacts(profileText))
    : offline(request);
  recordAIUsage({
    ...usage,
    provider: "rules",
    model: "templates",
    status: "success",
    durationMs: Date.now() - started,
  });
  return {
    provider: "rules",
    model: "templates",
    text,
    fallbackUsed: !!reason,
    requestedProvider,
    reason,
    fallbackReason: reason,
  };
}
