import { expect, test } from "@playwright/test";

async function openLanding(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Necessary only" }).click();
}

test("landing navigation, theme, legal links and cookie preferences", async ({ page }) => {
  await openLanding(page);
  const nav = page.locator(".navbar");
  await expect(nav.getByRole("link", { name: "CareerSphere" })).toHaveAttribute("href", "/");
  await expect(nav.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/login");
  await expect(nav.getByRole("link", { name: "Get Started" })).toHaveAttribute("href", "/register");
  await page.getByRole("switch", { name: "Switch to Dark Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const button of [
    nav.getByRole("link", { name: "Get Started", exact: true }),
    page.getByRole("link", { name: /Build My Resume/ }),
    page.getByRole("link", { name: /Create Portfolio/ }),
    page.getByRole("button", { name: "Send Message" }),
  ]) {
    await expect(button).toHaveCSS("color", "rgb(11, 17, 32)");
    await expect(button).toHaveCSS("background-color", "rgb(59, 130, 246)");
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("switch", { name: "Switch to Light Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  for (const [label, id] of [["FAQ", "faq"], ["Contact", "contact"]]) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    await expect(page.locator("#" + id + " h2")).toBeInViewport();
    await page.goto("/");
  }

  const footer = page.locator("footer:visible");
  await footer.getByRole("link", { name: "Contact Us" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#contact h2")).toBeInViewport();
  await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveCount(2);
  await expect(footer.getByRole("link", { name: "Terms and Conditions" })).toHaveCount(2);
  await footer.getByRole("button", { name: /cookie and diagnostics preferences/i }).click();
  await expect(page.getByRole("dialog", { name: /cookie and diagnostics/i })).toBeVisible();
  await page.getByRole("button", { name: "Accept optional diagnostics" }).click();
  expect((await page.context().cookies()).find(cookie => cookie.name === "cs_cookie_consent")?.value).toBe("all");
  await footer.getByRole("button", { name: /cookie and diagnostics preferences/i }).click();
  await page.getByRole("button", { name: "Necessary only" }).click();
});

test("landing mobile menu and responsive sections fit narrow through desktop widths", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openLanding(page);
  const toggle = page.getByRole("button", { name: "Open navigation menu" });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeHidden();
  await toggle.click();
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "FAQ" }).focus();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(nav).toBeHidden();
  await toggle.click();
  await nav.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(nav).toBeHidden();
  await expect(page.locator("#contact h2")).toBeInViewport();

  for (const width of [320, 375, 768, 1024, 1051, 1440]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator("footer:visible").scrollIntoViewIfNeeded();
    await expect(page.locator("footer:visible")).toBeInViewport();
  }
});

test("landing studio scene tabs, resume previews, portfolio cards and FAQ", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openLanding(page);
  const studio = page.getByRole("region", { name: /interactive product demonstration/ });
  const tabs = studio.getByRole("tab");
  await tabs.first().click();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Tab");
  await expect(studio.getByRole("tabpanel")).toBeFocused();
  for (const tab of await tabs.all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(studio.getByRole("tabpanel")).toBeVisible();
  }
  await tabs.first().click();
  await studio.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await studio.getByRole("button", { name: /play product demonstration/i }).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true", { timeout: 7000 });
  await studio.getByRole("button", { name: /pause product demonstration/i }).click();

  for (const preview of await page.locator('[aria-labelledby="resume-showcase-title"]:visible article button').all()) {
    await preview.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Use Template" })).toHaveAttribute("href", /template=/);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await expect(preview).toBeFocused();
  }
  await expect(page.locator('[aria-labelledby="portfolio-showcase-title"]:visible article a')).toHaveCount(3);
  const faq = page.locator("#faq");
  for (const button of await faq.getByRole("button").all()) {
    if (await button.getAttribute("aria-expanded") === "true") await button.click();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(faq.locator('[role="region"]:not([aria-hidden="true"])')).toHaveCount(1);
    await page.keyboard.press("Space");
    await expect(button).toHaveAttribute("aria-expanded", "false");
  }
});

test("landing contact validates and handles pending, API errors and retry", async ({ page }) => {
  await openLanding(page);
  const form = page.locator("#contact form");
  const name = form.getByRole("textbox", { name: "Full Name", exact: true });
  const email = form.locator("[name=email]");
  const message = form.getByRole("textbox", { name: "Message", exact: true });
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(name).toBeFocused();
  await name.fill("Landing QA");
  await email.fill("invalid");
  await message.fill("Synthetic landing page test message.");
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(email).toBeFocused();
  await email.fill("landing-qa@example.invalid");
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(form.getByRole("alert")).toContainText("choose a topic");
  await form.getByRole("button", { name: "Topic" }).click();
  await page.getByRole("option", { name: "Other" }).click();

  await name.fill("  ");
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(form.getByRole("alert")).toContainText("at least two characters");
  await name.fill("Landing QA");

  const responses = [429, 400, 503, null, 201];
  await page.route("**/api/contact", async route => {
    expect(route.request().postDataJSON().topic).toBe("Other");
    await expect(form.getByRole("button", { name: "Sending…" })).toBeDisabled();
    const status = responses.shift();
    if (status === null) {
      await route.abort("failed");
      return;
    }
    await route.fulfill({ status, json: { success: status === 201 } });
  });
  await form.getByRole("button", { name: "Send Message" }).click();
  await expect(form.getByRole("alert")).toContainText("Too many requests");
  await form.getByRole("button", { name: "Retry" }).click();
  await expect(form.getByRole("alert")).toContainText("Check your email");
  await form.getByRole("button", { name: "Retry" }).click();
  await expect(form.getByRole("alert")).toContainText("couldn't save");
  await form.getByRole("button", { name: "Retry" }).click();
  await expect(form.getByRole("alert")).toContainText("couldn't confirm delivery");
  await expect(message).toHaveValue("Synthetic landing page test message.");
  await form.getByRole("button", { name: "Retry" }).click();
  await expect(form.getByRole("status")).toContainText("Thanks!");
  await expect(message).toHaveValue("");
});

test("landing renders one set of fragment targets and respects contact voice settings", async ({ page }) => {
  await page.route("**/api/speech/settings", route => route.fulfill({
    json: { settings: { enabled: true, modules: { contact: false } } },
  }));
  const settings = page.waitForResponse("**/api/speech/settings");
  await openLanding(page);
  await settings;
  await expect(page.locator("#workflow-title")).toHaveCount(1);
  await expect(page.locator("#faq")).toHaveCount(1);
  await expect(page.locator("#contact")).toHaveCount(1);
  await expect(page.locator("#contact [data-voice-mic]")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Message", exact: true })).toBeEditable();
  await expect(page).toHaveTitle("CareerSphere | One Profile, Complete Career Kit");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", await page.title());
});
