import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_PROVIDERS,
  getProviderApiKey,
  getProviderConfig,
  getProviderCredentialInfo,
} from "../src/lib/server/ai/providerCatalog.mjs";
import * as gemini from "../src/lib/server/ai/providers/gemini.js";
import * as openaiCompatible from "../src/lib/server/ai/providers/openaiCompatible.js";

test("AI provider registry keeps strictly the 4 allowed providers and routes legacy IDs safely", () => {
  assert.deepEqual(
    AI_PROVIDERS.map((p) => p.id),
    ["gemini", "groq", "openrouter", "rules"]
  );
  const groq = getProviderConfig("groq");
  assert.equal(groq.envKey, "GROQ_API_KEY");
  assert.equal(groq.baseUrl, "https://api.groq.com/openai/v1");

  // Removed legacy IDs must gracefully fall back to primary route without throwing
  for (const legacy of ["ollama", "openai", "anthropic", "xai", "deepseek", "mistral"]) {
    assert.equal(getProviderConfig(legacy), null);
    assert.deepEqual(
      providerRoute("profile-extract", legacy, { fallback: true, routingMode: "auto" }),
      ["gemini", "openrouter"]
    );
    assert.deepEqual(
      providerRoute("resume-assist", legacy, { fallback: true, routingMode: "auto" }),
      ["groq", "openrouter"]
    );
  }
});

test("Gemini resolves GEMINI_API_KEY with GOOGLE_GENERATIVE_AI_API_KEY alias fallback and never leaks keys", () => {
  const prevPrimary = process.env.GEMINI_API_KEY;
  const prevAlias = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-secret-alias-value";
    assert.equal(getProviderApiKey("gemini"), "test-secret-alias-value");
    const info = getProviderCredentialInfo("gemini");
    assert.equal(info.hasCredential, true);
    assert.equal(info.activeEnvKey, "GOOGLE_GENERATIVE_AI_API_KEY");
    assert.equal(info.aliasDetected, true);
  } finally {
    if (prevPrimary === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevPrimary;
    if (prevAlias === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    else process.env.GOOGLE_GENERATIVE_AI_API_KEY = prevAlias;
  }
});

test("Gemini model discovery paginates all pages and classifies compatible vs embedding models", async () => {
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async (url) => {
    calls += 1;
    const u = new URL(url);
    if (!u.searchParams.get("pageToken")) {
      return new Response(
        JSON.stringify({
          models: [
            { name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedGenerationMethods: ["generateContent"] },
            { name: "models/text-embedding-004", displayName: "Embedding", supportedGenerationMethods: ["embedContent"] },
          ],
          nextPageToken: "page-2",
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        models: [
          { name: "models/gemini-2.5-pro", displayName: "Gemini 2.5 Pro", supportedGenerationMethods: ["generateContent"] },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const models = await gemini.listModels("fake-key");
    assert.equal(calls, 2);
    assert.equal(models.length, 3);
    assert.equal(models.find((m) => m.id === "gemini-2.5-flash")?.compatible, true);
    assert.equal(models.find((m) => m.id === "text-embedding-004")?.compatible, false);
    assert.equal(models.find((m) => m.id === "gemini-2.5-pro")?.compatible, true);
  } finally {
    global.fetch = originalFetch;
  }
});

test("OpenRouter model normalization preserves free vs paid pricing metadata", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        data: [
          { id: "meta-llama/llama-3.3-70b-instruct:free", pricing: { prompt: "0", completion: "0" } },
          { id: "openai/gpt-4o", pricing: { prompt: "0.000005", completion: "0.000015" } },
        ],
      }),
      { status: 200 }
    );
  try {
    const models = await openaiCompatible.listModels(getProviderConfig("openrouter"), "fake-key");
    assert.equal(models.find((m) => m.id.endsWith(":free"))?.free, true);
    assert.equal(models.find((m) => m.id === "openai/gpt-4o")?.free, false);
  } finally {
    global.fetch = originalFetch;
  }
});

import { automaticModel, eligibleModel } from "../src/lib/server/ai/costGuard.mjs";
import { diagnosticMessage } from "../src/lib/server/ai/aiErrors.js";

test("automatic selection requires a live eligible text model and a verified mixed-tier account", () => {
  const policy = { freeOnly: true, allowPaid: false };
  const env = { CAREERSPHERE_VERIFIED_FREE_ACCOUNTS: "gemini,groq" };
  const list = ids => ids.map(id => ({ id }));
  const groq = list(["whisper-large-v3", "openai/gpt-oss-safeguard-20b", "openai/gpt-oss-20b"]);
  assert.equal(automaticModel("groq", groq, policy, env), undefined);
  groq.push({id:"openai/gpt-oss-120b"});
  assert.equal(automaticModel("groq", groq, policy, env), "openai/gpt-oss-120b");
  assert.equal(automaticModel("groq", groq, policy, {}), undefined);
  assert.equal(automaticModel("gemini", list(["gemini-pro-preview","gemini-3.5-flash-lite"]), policy, env), "gemini-3.5-flash-lite");
  assert.equal(automaticModel("gemini", list(["gemini-pro-preview"]), policy, env), undefined);
  assert.equal(automaticModel("openrouter", list(["paid/chat","openrouter/free"]), policy), "openrouter/free");
  assert.equal(automaticModel("openrouter", [{id:"org/chat",free:true} ], policy), undefined);
  assert.equal(eligibleModel("openrouter", {id:"org/chat:free", compatible:false}, policy), false);
  for (const p of ["xai","openai","mistral","deepseek","anthropic"])
    assert.equal(automaticModel(p, list(["text"]), policy), undefined);
});
test("admin diagnostics preserve upstream status without exposing a credential or raw payload", () => {
  for (const status of [400,401,403,404,429]) {
    const detail = diagnosticMessage(status,{error:{message:"Rejected testValue."},request:"not public"},["testValue"]);
    assert.ok(detail.includes("HTTP "+status));
    assert.ok(!detail.includes("testValue") && !detail.includes("not public"));
  }
});

import { freePolicy, providerRoute } from "../src/lib/server/ai/costGuard.mjs";

test("automatic requests route by task and reserve OpenRouter for fallback", () => {
  const settings = freePolicy({disabledProviders: [], fallback:true, allowPaid:true});
  assert.equal(settings.allowPaid, false);
  assert.equal(settings.freeOnly, true);
  for (const id of ["ollama","openai","anthropic","mistral","deepseek","xai"])
    assert.equal(getProviderConfig(id), null);
  for (const feature of ["profile-extract","job-match","ats"])
    assert.deepEqual(providerRoute(feature,"auto",settings), ["gemini","openrouter"]);
  for (const feature of ["portfolio","cover-letter","resume-assist","improve"])
    assert.deepEqual(providerRoute(feature,"auto",settings), ["groq","openrouter"]);
  assert.deepEqual(providerRoute("portfolio","rules",settings), ["rules"]);
  assert.deepEqual(providerRoute("portfolio","auto",{...settings,fallback:false}), ["groq"]);
  assert.deepEqual(providerRoute("portfolio","auto",{...settings,routingMode:"local"}), ["rules"]);
});
