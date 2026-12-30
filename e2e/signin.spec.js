import { test, expect } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3001";
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
];

test("Page 02 /signin renders cleanly, toggles password, validates inputs, and routes links", async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto(`${BASE}/signin`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByText(/email address or username/i)).toBeVisible();

  // Password show/hide toggle + aria-pressed
  const passwordInput = page.locator("#auth-password");
  const toggleBtn = page.getByRole("button", { name: /show password/i });
  await expect(passwordInput).toHaveAttribute("type", "password");
  await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
  await toggleBtn.click();
  await expect(passwordInput).toHaveAttribute("type", "text");
  await expect(page.getByRole("button", { name: /hide password/i })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /hide password/i }).click();
  await expect(passwordInput).toHaveAttribute("type", "password");

  // Validation: invalid email
  await page.locator("#auth-email").fill("not@");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("alert").first()).toContainText(/email/i);

  // Validation: empty password
  await page.locator("#auth-email").fill("qa-nobody@example.com");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByRole("alert").first()).toContainText(/password/i);

  // Links present and pointing to correct routes
  await expect(page.getByRole("link", { name: "Forgot Password?" })).toHaveAttribute("href", "/forgot-password");
  await expect(page.getByRole("link", { name: "Create Account" })).toHaveAttribute("href", /\/register/);
  await expect(page.getByRole("link", { name: /Back to home/i })).toHaveAttribute("href", "/");

  // Dark mode + Light mode render check
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

  expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toHaveLength(0);
  expect(
    consoleErrors.filter((e) => !/favicon|hydration|401|403/i.test(e)),
    `Unexpected console errors: ${consoleErrors.join("; ")}`
  ).toHaveLength(0);
});

test("Page 02 /signin fits all 7 viewports with zero horizontal overflow", async ({ page }) => {
  await page.goto(`${BASE}/signin`, { waitUntil: "networkidle" });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}: ${overflow}px`).toBeLessThanOrEqual(1);
  }
});

test("Page 02 /api/auth/login enforces validation and non-enumerating 401", async ({ request }) => {
  const badEmail = await request.post(`${BASE}/api/auth/login`, {
    data: { email: "not-an-email", password: "secret" },
  });
  expect(badEmail.status()).toBe(400);

  const emptyPwd = await request.post(`${BASE}/api/auth/login`, {
    data: { email: "qa-nobody@example.com", password: "" },
  });
  expect(emptyPwd.status()).toBe(400);

  const wrongCreds = await request.post(`${BASE}/api/auth/login`, {
    data: { email: "qa-nonexistent-999@example.com", password: "WrongPassword123!" },
  });
  expect([401, 403]).toContain(wrongCreds.status());
});
