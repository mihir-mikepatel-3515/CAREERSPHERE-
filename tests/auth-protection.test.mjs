import { test } from "node:test";
import assert from "node:assert/strict";
import { rateLimitFailure } from "../src/lib/server/rateLimitFailure.mjs";
import { getSupabaseServerConfig } from "../src/lib/supabase/server-config.mjs";
import { signAdminSessionToken, verifyAdminSessionToken } from "../src/lib/server/adminSession.js";
import { randomUUID } from "node:crypto";

test("unavailable protection fails safely without disclosing upstream details", () => {
  for (const [error, reason] of [
    [undefined, "missing-or-invalid-server-config"],
    [{message:"TypeError: fetch failed"}, "supabase-unreachable"],
    [{code:"PGRST202"}, "missing-schema-or-rpc"],
    [{code:"42501"}, "permission-or-key"],
    [{code:"INVALID_RESULT"}, "invalid-rpc-response"],
  ]) {
    const detail = error && {...error, details: "private diagnostics"};
    const result = rateLimitFailure("admin-login", detail);
    assert.equal(result.reason, reason);
    assert.doesNotMatch(JSON.stringify(result), /private diagnostics/);
    assert.equal(result.message, "Administrator sign-in is temporarily unavailable. Please try again shortly.");
  }
});
test("local server config rejects missing or invalid secret without using public credentials", () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SECRET_KEY;
  assert.equal(getSupabaseServerConfig(), null);
  process.env.SUPABASE_SECRET_KEY = "sb_publishable_invalid";
  assert.equal(getSupabaseServerConfig(), null);
});
test("admin session expires server-side after eight hours", async t => {
  process.env.ADMIN_SESSION_SECRET = randomUUID();
  const now = Date.now();
  t.mock.method(Date, "now", () => now);
  const token = await signAdminSessionToken({userId:randomUUID(),email:"qa@example.org"});
  assert.equal((await verifyAdminSessionToken(token)).role,"admin");
  Date.now.mock.mockImplementation(() => now + 8 * 3600 * 1000);
  assert.equal(await verifyAdminSessionToken(token),null);
});
