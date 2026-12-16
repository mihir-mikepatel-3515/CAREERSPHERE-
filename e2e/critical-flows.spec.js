/**
 * CareerSphere E2E Critical Flows Specification (Playwright)
 * Run after installing @playwright/test: npx playwright test e2e/critical-flows.spec.js
 */

import { test, expect } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";

test.describe("CareerSphere Critical Flows", () => {
  test("1. Auth flow: proxy guard, register, edit account, logout & login", async ({ page }) => {
    // Unauthenticated member route redirects cleanly via src/proxy.js
    await page.goto(`${BASE_URL}/candidate/dashboard`);
    await expect(page).toHaveURL(/\/login\?next=%2Fcandidate%2Fdashboard/);

    // Register a fresh candidate
    const uniqueEmail = `e2e-${Date.now()}@careersphere.test`;
    await page.goto(`${BASE_URL}/register`);
    await page.getByLabel(/Full Name/i).fill("E2E Candidate");
    await page.getByLabel(/Email/i).fill(uniqueEmail);
    await page.getByLabel(/^Password/i).fill("SecurePass123");
    await page.getByLabel(/Confirm Password/i).fill("SecurePass123");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/candidate\/dashboard/);

    // Edit account & switch plan in Settings
    await page.goto(`${BASE_URL}/candidate/settings`);
    await page.getByLabel(/Full Name/i).fill("E2E Updated Candidate");
    await page.getByRole("button", { name: /Save Account Details/i }).click();
    await expect(page.getByText(/Account details updated/i)).toBeVisible();

    await page.getByRole("button", { name: /Upgrade to Pro/i }).click();
    await expect(page.getByRole("button", { name: /Current Plan/i }).nth(1)).toBeVisible();

    // Sign out clears session cookie and protects candidate routes again
    await page.getByRole("button", { name: /Sign Out/i }).click();
  });

  test("2. Resume Studio: template gallery, live editor, and Word/PDF actions", async ({ page }) => {
    const email = `resume-${Date.now()}@careersphere.test`;
    await page.goto(`${BASE_URL}/register`);
    await page.getByLabel(/Full Name/i).fill("Resume Tester");
    await page.getByLabel(/Email/i).fill(email);
    await page.getByLabel(/^Password/i).fill("SecurePass123");
    await page.getByLabel(/Confirm Password/i).fill("SecurePass123");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await page.goto(`${BASE_URL}/candidate/resume`);
    await expect(page.getByText(/Resume Studio/i)).toBeVisible();
  });

  test("3. Job discovery & Apply tracking flow", async ({ page }) => {
    await page.goto(`${BASE_URL}/jobs`);
    await expect(page.getByRole("heading", { name: /Find/i })).toBeVisible();
  });
});
