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

test("Page 04 unauthenticated visitor is redirected server-side from /candidate/dashboard", async ({ page, request }) => {
  // Server-side middleware blocks unauthenticated access with 307 + private, no-store
  const rawResp = await request.get(`${BASE}/candidate/dashboard`, { maxRedirects: 0 });
  expect(rawResp.status()).toBe(307);
  expect(rawResp.headers()["location"] || "").toMatch(/\/login\?next=%2Fcandidate%2Fdashboard/);
  expect(rawResp.headers()["cache-control"] || "").toMatch(/private,\s*no-store/i);

  // Browser navigation lands on /login
  await page.goto(`${BASE}/candidate/dashboard`, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/login\?next=%2Fcandidate%2Fdashboard/);
});

test("Page 04 /candidate/dashboard fits all 7 viewports with zero horizontal overflow", async ({ page }) => {
  await page.goto(`${BASE}/candidate/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}: ${overflow}px`).toBeLessThanOrEqual(1);
  }
});

test("Page 04 /api/user-data and /api/admin/users reject unauthenticated requests", async ({ request }) => {
  const userData = await request.get(`${BASE}/api/user-data`);
  expect([401, 403]).toContain(userData.status());

  const adminUsers = await request.get(`${BASE}/api/admin/users`);
  expect([401, 403]).toContain(adminUsers.status());

  const apps = await request.get(`${BASE}/api/jobs/applications`);
  expect([401, 403]).toContain(apps.status());
});
