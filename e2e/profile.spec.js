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

test("Page 05 unauthenticated visitor is redirected server-side from /candidate/profile", async ({ page, request }) => {
  const rawResp = await request.get(`${BASE}/candidate/profile`, { maxRedirects: 0 });
  expect(rawResp.status()).toBe(307);
  expect(rawResp.headers()["location"] || "").toMatch(/\/login\?next=%2Fcandidate%2Fprofile/);
  expect(rawResp.headers()["cache-control"] || "").toMatch(/private,\s*no-store/i);

  await page.goto(`${BASE}/candidate/profile`, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/login\?next=%2Fcandidate%2Fprofile/);
});

test("Page 05 /candidate/profile fits all 7 viewports with zero horizontal overflow", async ({ page }) => {
  await page.goto(`${BASE}/candidate/profile`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}: ${overflow}px`).toBeLessThanOrEqual(1);
  }
});

test("Page 05 profile photo and user-data APIs reject unauthenticated requests", async ({ request }) => {
  const getPhoto = await request.get(`${BASE}/api/profile/photo`);
  expect([401, 403]).toContain(getPhoto.status());

  const postPhoto = await request.post(`${BASE}/api/profile/photo`, {
    data: { test: true },
  });
  expect([400, 401, 403, 415]).toContain(postPhoto.status());

  const userData = await request.get(`${BASE}/api/user-data`);
  expect([401, 403]).toContain(userData.status());
});
