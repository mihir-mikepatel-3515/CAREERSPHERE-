import { test, expect } from "@playwright/test";

test.use({ trace: "off", screenshot: "off", video: "off" });

test("admin credentials are rejected by member sign-in", async ({ request }) => {
  test.skip(
    !process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD,
    "Set dedicated E2E administrator credentials to verify portal separation."
  );

  const credentials = {
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
  };
  const memberAttempt = await request.post("/api/auth/login", {
    data: { ...credentials, role: "member" },
  });
  expect([401, 403]).toContain(memberAttempt.status());
  if (memberAttempt.status() === 403) {
    expect((await memberAttempt.json()).message).toMatch(/administrator sign-in page/i);
  }

  const adminAttempt = await request.post("/api/auth/login", {
    data: { ...credentials, role: "admin" },
  });
  expect(adminAttempt.ok()).toBeTruthy();
  expect((await adminAttempt.json()).user.role).toBe("admin");
});
