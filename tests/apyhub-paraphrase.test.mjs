import test from "node:test";
import assert from "node:assert/strict";
import { paraphraseWithApyHub } from "../src/lib/server/ai/providers/apyhub.js";

test("paraphraseWithApyHub requires APYHUB_API_KEY", async () => {
  const prev = process.env.APYHUB_API_KEY;
  delete process.env.APYHUB_API_KEY;
  try {
    await assert.rejects(
      () => paraphraseWithApyHub({ content: "Hello world" }),
      (err) => err.code === "NOT_CONFIGURED" && err.status === 503
    );
  } finally {
    if (prev !== undefined) process.env.APYHUB_API_KEY = prev;
  }
});

test("paraphraseWithApyHub submits job, polls status with apy-token, and extracts paraphrase", async () => {
  const prevKey = process.env.APYHUB_API_KEY;
  const prevFetch = globalThis.fetch;
  process.env.APYHUB_API_KEY = "test-apy-token";
  const calls = [];
  let pollCount = 0;

  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers });
    if (String(url).endsWith("/paraphrase")) {
      return new Response(JSON.stringify({ job_id: "job-123" }), {
        status: 202,
        headers: { "content-type": "application/json" },
      });
    }
    pollCount += 1;
    if (pollCount === 1) {
      return new Response(
        JSON.stringify({ data: { attributes: { status: "queued" } } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        data: {
          attributes: {
            status: "success",
            result: { paraphrase: "Results-driven software engineer specializing in React and Node.js." },
          },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  try {
    const result = await paraphraseWithApyHub({
      content: "I am a software engineer who works with React and Node.js.",
      pollIntervalMs: 1,
    });
    assert.equal(result.provider, "apyhub");
    assert.equal(result.text, "Results-driven software engineer specializing in React and Node.js.");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers["apy-token"], "test-apy-token");
    assert.equal(calls[1].method, "GET");
    assert.equal(calls[1].headers["apy-token"], "test-apy-token");
    assert.equal(pollCount, 2);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.APYHUB_API_KEY;
    else process.env.APYHUB_API_KEY = prevKey;
  }
});

test("paraphraseWithApyHub handles 429 quota/rate limit errors", async () => {
  const prevKey = process.env.APYHUB_API_KEY;
  const prevFetch = globalThis.fetch;
  process.env.APYHUB_API_KEY = "test-apy-token";
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "Too many requests" }), { status: 429 });
  try {
    await assert.rejects(
      () => paraphraseWithApyHub({ content: "Test paragraph" }),
      (err) => err.code === "RATE_LIMITED" && err.status === 429
    );
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.APYHUB_API_KEY;
    else process.env.APYHUB_API_KEY = prevKey;
  }
});
