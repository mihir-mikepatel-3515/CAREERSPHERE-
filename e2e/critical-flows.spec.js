import { test, expect } from "@playwright/test";

test.describe("CareerSphere public and protected flows", () => {
  test("homepage, job board, login and registration render", async ({ page }) => {
    for (const path of ["/", "/jobs", "/login", "/register"]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} response`).toBeLessThan(500);
      if (path === "/") {
        expect(response?.headers()["x-frame-options"]).toBe("DENY");
        expect(response?.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
        expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
      }
      await expect(page.locator("body")).not.toBeEmpty();
    }
    await page.goto("/jobs");
    await expect(page.getByRole("heading", { name: /find jobs/i })).toBeVisible();
    await page.goto("/register");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/^password/i)).toBeVisible();
  });

  test("candidate and admin pages redirect anonymous visitors to sign in", async ({ page }) => {
    await page.goto("/candidate/dashboard");
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("privacy choices can be accepted, rejected, and reopened", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("dialog", { name: /cookie and diagnostics preferences/i })).toBeVisible();
    await page.getByRole("button", { name: /necessary only/i }).click();
    await expect(page.getByRole("dialog", { name: /cookie and diagnostics preferences/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /change cookie and diagnostics preferences/i })).toBeVisible();
    await page.getByRole("button", { name: /change cookie and diagnostics preferences/i }).click();
    await page.getByRole("button", { name: /accept optional diagnostics/i }).click();
    expect(await page.evaluate(() => document.cookie)).toContain("cs_cookie_consent=all");
  });

  test("robots and sitemap metadata routes render", async ({ request }) => {
    const [robots, sitemap] = await Promise.all([request.get("/robots.txt"), request.get("/sitemap.xml")]);
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toMatch(/Disallow: \/candidate/);
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/jobs");
  });

  test("job search provides a setup message when Supabase is not configured", async ({ request }) => {
    const response = await request.get("/api/job-board");
    if (response.status() === 503) {
      const body = await response.json();
      expect(body.message).toMatch(/configured|migration|protection/i);
    } else {
      expect(response.ok()).toBeTruthy();
      expect((await response.json()).success).toBeTruthy();
    }
  });

  test("authenticated application flow can be exercised with a dedicated test account", async ({ page }) => {
    test.skip(!process.env.E2E_CANDIDATE_EMAIL || !process.env.E2E_CANDIDATE_PASSWORD, "Set dedicated E2E candidate credentials to exercise account-backed application flows.");
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(process.env.E2E_CANDIDATE_EMAIL);
    await page.getByLabel(/^password/i).fill(process.env.E2E_CANDIDATE_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/candidate\//);
    await page.goto("/candidate/applications");
    await expect(page.locator("body")).not.toBeEmpty();
  });
});
