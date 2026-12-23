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
