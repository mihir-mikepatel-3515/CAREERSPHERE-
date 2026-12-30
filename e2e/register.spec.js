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

test("Page 03 /register renders cleanly, toggles passwords, validates fields, and links correctly", async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

  // Password visibility toggles
  const pwd = page.locator("#auth-password");
  const confirmPwd = page.locator("#auth-confirm-password");
  await expect(pwd).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(pwd).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(pwd).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Show confirm password" }).click();
  await expect(confirmPwd).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide confirm password" }).click();
  await expect(confirmPwd).toHaveAttribute("type", "password");

  // Validation checks
  await page.locator("#auth-email").fill("bad-email");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByRole("alert").first()).toContainText(/valid email/i);

  await page.locator("#auth-email").fill("qa-test@example.com");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByRole("alert").first()).toContainText(/first and last/i);

  await page.locator("#firstName").fill("Test");
  await page.locator("#lastName").fill("User");
  await page.locator("#auth-password").fill("short");
  await page.locator("#auth-confirm-password").fill("short");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByRole("alert").first()).toContainText(/8 characters/i);

  await page.locator("#auth-password").fill("ValidPass123!");
  await page.locator("#auth-confirm-password").fill("Mismatch123!");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByRole("alert").first()).toContainText(/match/i);

  // Navigation links
  await expect(page.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", /\/login/);
  await expect(page.getByRole("link", { name: /Back to home/i })).toHaveAttribute("href", "/");

  // Dark/Light mode render
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

  expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toHaveLength(0);
  expect(
    consoleErrors.filter((e) => !/favicon|hydration|401|403/i.test(e)),
    `Unexpected console errors: ${consoleErrors.join("; ")}`
  ).toHaveLength(0);
});

test("Page 03 /register fits all 7 viewports with zero horizontal overflow", async ({ page }) => {
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}: ${overflow}px`).toBeLessThanOrEqual(1);
  }
});

test("Page 03 /api/auth/register rejects demo bypass, non-JSON, and invalid payloads", async ({ request }) => {
  const nonJson = await request.post(`${BASE}/api/auth/register`, {
    headers: { "Content-Type": "text/plain" },
    data: "hello",
  });
  expect(nonJson.status()).toBe(415);

  const demoBypass = await request.post(`${BASE}/api/auth/register`, {
    data: { action: "email", code: "12345" },
  });
  expect(demoBypass.status()).toBe(403);

  const invalid = await request.post(`${BASE}/api/auth/register`, {
    data: { firstName: "", lastName: "", country: "IN", mobile: "123", email: "bad", password: "1", confirmPassword: "2" },
  });
  expect(invalid.status()).toBe(400);
});
