import { test, expect } from "@playwright/test";

test.use({ trace:"off",video:"off",screenshot:"off" });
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
    await expect(page.getByRole("heading", { name: /job finder/i })).toBeVisible();
    await page.goto("/register");
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/^password/i)).toBeVisible();
  });

  test("landing offers both builders, the curated gallery and guest job search",async ({page})=>{
    await page.goto("/");
    await expect(page.getByRole("heading",{name:"One Profile, Complete Career Kit",exact:true})).toBeVisible();
    for(const [name,route] of [["Get Started Free →","/register"],["Browse All Resume Templates →","/templates"],["Browse Portfolio Templates →","/templates?type=portfolio"]]){
      await expect(page.getByRole("main").getByRole("link",{name,exact:true}).first()).toHaveAttribute("href",route);
    }
    await expect(page.locator('a[href="/jobs"]').first()).toBeAttached();
    await page.goto("/templates");
    await expect(page.locator('main a[href*="?template="]').nth(23)).toBeAttached();
    await page.goto("/jobs");
    await expect(page.locator("#job-search-keyword")).toBeVisible();
    await expect(page.locator("#job-search-location")).toBeVisible();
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
      expect(body.message).toMatch(/temporarily unavailable|configured|migration|protection/i);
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
    await expect(page).toHaveURL(/\/candidate\//, { timeout: 30000 });
    await page.goto("/candidate/applications");
    await expect(page.locator("body")).not.toBeEmpty();

    const workflow = await page.evaluate(async () => {
      const externalJobId = `MANUAL-${Date.now()}`;
      const snapshot = {
        external_job_id: externalJobId,
        title: "Senior Product Designer",
        company: "Synthetic Test Studio",
        location: "Ahmedabad, Gujarat",
        sourceName: "Synthetic test provider",
        sourceUrl: "https://example.test/jobs/e2e",
        employmentType: "Full-time",
      };
      const request = async (path, method, body) => {
        const response = await fetch(path, {
          method,
          headers: body ? { "content-type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          cache: "no-store",
        });
        return { status: response.status, body: await response.json() };
      };

      let applicationId = null;
      let created;
      let duplicate;
      let unconfirmed;
      let confirmed;
      let removed;
      let afterDelete;
      try {
        created = await request("/api/jobs/applications", "POST", {
          jobId: externalJobId,
          jobSnapshot: snapshot,
          manual: true,
          status: "started",
        });
        applicationId = created.body.application?.id || null;
        if (applicationId) {
          duplicate = await request("/api/jobs/applications", "POST", {
            jobId: externalJobId,
            jobSnapshot: snapshot,
            manual: true,
            status: "started",
          });
          unconfirmed = await request(`/api/jobs/applications/${applicationId}`, "PATCH", {
            status: "applied",
          });
          confirmed = await request(`/api/jobs/applications/${applicationId}`, "PATCH", {
            status: "applied",
            confirmedExternalSubmission: true,
          });
        }
      } finally {
        if (applicationId) {
          removed = await request(`/api/jobs/applications/${applicationId}`, "DELETE");
          afterDelete = await request(`/api/jobs/applications/${applicationId}`, "GET");
        }
      }

      return {
        created: { status: created?.status, application: created?.body.application },
        duplicate: { status: duplicate?.status },
        unconfirmed: { status: unconfirmed?.status, code: unconfirmed?.body.code },
        confirmed: {
          status: confirmed?.status,
          application: confirmed?.body.application,
        },
        removed: { status: removed?.status },
        afterDelete: { status: afterDelete?.status },
      };
    });

    expect(workflow.created.status).toBe(201);
    expect(workflow.created.application.status).toBe("started");
    expect(workflow.created.application.appliedAt).toBeNull();
    expect(workflow.duplicate.status).toBe(409);
    expect(workflow.unconfirmed).toMatchObject({
      status: 400,
      code: "EXTERNAL_SUBMISSION_CONFIRMATION_REQUIRED",
    });
    expect(workflow.confirmed.status).toBe(200);
    expect(workflow.confirmed.application.status).toBe("applied");
    expect(workflow.confirmed.application.appliedAt).toBeTruthy();
    expect(workflow.removed.status).toBe(200);
    expect(workflow.afterDelete.status).toBe(404);
  });
});
