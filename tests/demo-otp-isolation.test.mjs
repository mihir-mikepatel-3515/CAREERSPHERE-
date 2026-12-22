import test from "node:test";
import assert from "node:assert/strict";
import { signAdminSessionToken, verifyAdminSessionToken } from "../src/lib/server/adminSession.js";

test("admin session token signs and verifies valid admin payload", async () => {
  const prev = process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET = "unit-test-admin-secret-32-chars-minimum";
  try {
    const token = await signAdminSessionToken({
      userId: "admin-uuid-123",
      email: "admin@example.test",
    });
    const payload = await verifyAdminSessionToken(token);
    assert.equal(payload.sub, "admin-uuid-123");
    assert.equal(payload.email, "admin@example.test");
    assert.equal(payload.role, "admin");

    // Tampered token must fail
    const tampered = token.slice(0, -4) + "AAAA";
    assert.equal(await verifyAdminSessionToken(tampered), null);
  } finally {
    if (prev === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = prev;
  }
});
