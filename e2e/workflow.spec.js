import { test, expect } from "@playwright/test";

test("homepage walkthrough advances, pauses, wraps and routes visitors to registration", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("button", { name: /necessary only/i }).click();
  const tour = page.getByRole("region", { name: /How CareerSphere Works/ });
  const steps = tour.getByRole("group", { name: "Walkthrough steps" }).getByRole("button");
  await expect(steps).toHaveCount(4);
  await expect(tour.getByRole("link", { name: /Get Started Free/ })).toHaveAttribute("href", "/register");
  await page.mouse.move(1, 1);
  await tour.scrollIntoViewIfNeeded();
  await expect(steps.nth(1)).toHaveAttribute("aria-pressed", "true", { timeout: 8500 });
  await tour.locator("#workflow-stage").hover();
  const bar = steps.nth(1).locator("span[aria-hidden=true]");
  await expect(bar).toHaveCSS("animation-play-state", "paused");
  await page.mouse.move(1, 1);
  await expect(bar).toHaveCSS("animation-play-state", "running");
  await tour.getByRole("button", { name: "Pause" }).click();
  await expect(bar).toHaveCSS("animation-play-state", "paused");
  await steps.nth(0).click();
  await tour.getByRole("button", { name: "Previous step" }).click();
  await expect(steps.last()).toHaveAttribute("aria-pressed", "true");
  await tour.getByRole("button", { name: "Next step" }).click();
  await expect(steps.first()).toHaveAttribute("aria-pressed", "true");
  await tour.getByRole("button", { name: "Play", exact: true }).click();
  await steps.nth(2).click();
  await expect(tour.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(steps.nth(2)).toHaveAttribute("aria-pressed", "true");
});

test("landing page hero, templates strip, and FAQ accordion order and accessibility", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /necessary only/i }).click();
  const h1 = page.getByRole("heading", { level: 1, name: "One Profile, Complete Career Kit" });
  await expect(h1).toHaveText("One Profile, Complete Career Kit");
  const workflowHeading = page.getByRole("heading", { name: /Build a Standout Career Kit/i });
  const templatesHeading = page.getByRole("heading", { name: /Pick a template and build your resume in minutes/i });
  const faqHeading = page.getByRole("heading", { name: /Frequently Asked Questions/i });
  await expect(workflowHeading).toBeVisible();
  await expect(templatesHeading).toBeVisible();
  await expect(faqHeading).toBeVisible();

  const positions = await page.evaluate(() => ({
    h1Top: document.querySelector("main:not([hidden] *) h1")?.getBoundingClientRect().top ?? 0,
    workflowTop: Array.from(document.querySelectorAll("main:not([hidden] *) h2")).find(e => e.textContent?.includes("Build a Standout Career Kit"))?.getBoundingClientRect().top ?? 0,
    templatesTop: Array.from(document.querySelectorAll("main:not([hidden] *) h2")).find(e => e.textContent?.includes("Pick a Template and Build Your Resume in Minutes"))?.getBoundingClientRect().top ?? 0,
    faqTop: Array.from(document.querySelectorAll("main:not([hidden] *) h2")).find(e => e.textContent?.includes("Frequently Asked Questions"))?.getBoundingClientRect().top ?? 0,
  }));
  expect(positions.h1Top).toBeLessThan(positions.workflowTop);
  expect(positions.workflowTop).toBeLessThan(positions.templatesTop);
  expect(positions.templatesTop).toBeLessThan(positions.faqTop);
  await expect(page.locator('[aria-labelledby="resume-showcase-title"]:visible article')).toHaveCount(3);
  await expect(page.locator('[aria-labelledby="portfolio-showcase-title"]:visible article')).toHaveCount(3);

  const faqButtons = page.locator("section#faq button");
  await expect(faqButtons).toHaveCount(6);
  await expect(faqButtons.nth(0)).toHaveAttribute("aria-expanded", "true");
  await faqButtons.nth(1).click();
  await expect(faqButtons.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(faqButtons.nth(0)).toHaveAttribute("aria-expanded", "false");
});

test("mobile walkthrough respects reduced motion and stays within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /necessary only/i }).click();
  const tour = page.getByRole("region", { name: /How CareerSphere Works/ });
  await expect(tour.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  for (const step of await tour.getByRole("group").getByRole("button").all()) {
    await step.click();
    await expect(step).toHaveAttribute("aria-pressed", "true");
    expect(await tour.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test("portfolio gallery opens directly and preserves the selected design", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /necessary only/i }).click();
  await page.getByRole("link", { name: "Browse Portfolio Templates →" }).click();
  await expect(page).toHaveURL(/templates\?type=portfolio/);
  await expect(page.getByRole("heading",{name:"Personal Online Portfolio Templates",exact:true})).toBeVisible();
  const gallery = page.locator("main > header + div");
  await expect(gallery.locator('a[href^="/candidate/portfolio?template="]')).toHaveCount(12);
  for (const id of [
    "editorial",
    "developer",
    "minimal",
    "executive",
    "bento",
    "dark-studio",
    "creative-studio",
    "glass",
    "swiss-grid",
    "terminal",
    "timeline",
    "showcase",
  ]) {
    await expect(gallery.locator(`a[href="/candidate/portfolio?template=${id}"]`)).toBeVisible();
  }
});
