import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const baseURL = "http://localhost:3001";
  const page = await browser.newPage({ baseURL });
  await page
    .context()
    .addCookies([
      { name: "cs_cookie_consent", value: "necessary", url: baseURL },
    ]);
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => console.log("error", e.name));
  page.on("console", (e) => {
    if (e.type() === "error") console.log("console", e.text().slice(0, 85));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(new URL(r.url()).pathname, r.status());
  });
  await page.goto("/", { timeout: 90000 });
  await page.locator("main .resume-sheet").first().waitFor({ timeout: 15000 });
  for (const width of [1366, 768, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(
      (d) => (document.documentElement.dataset.theme = d),
      width === 768 ? "dark" : "light",
    );
    await page.waitForTimeout(300);
    console.log(
      width,
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
        ...[
          document.body,
          document.documentElement,
          document.querySelector("main"),
          document.querySelector("main").parentElement,
        ].map((n) => getComputedStyle(n).overflowY),
      ]),
    );
    await page.screenshot({ path: ".env.audit/hero" + width + ".png" });
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect(page.locator("footer")).toBeInViewport();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  console.log("edit");
  await page.getByLabel("Full name", { exact: true }).fill("Nina Shah");
  await page.getByLabel("Template", { exact: true }).selectOption({ index: 1 });
  await page.getByRole("button", { name: "PDF preview" }).click();
  await expect(page.locator("dialog")).toContainText(/Nina Shah/i);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "CV", exact: true }).click();
  await page.getByRole("button", { name: "Jobs", exact: true }).click();
  await page.getByLabel("Sample job location").selectOption("Remote");
  await expect(page.getByText("Data Analyst")).toBeVisible();
  console.log("gallery");
  for (const b of await page.locator("article button").all()) {
    await b.click();
    await page.locator("dialog .resume-sheet").first().waitFor();
    await page.keyboard.press("Escape");
  }
  for (const link of await page.locator("footer a,article a").all()) {
    const href = await link.getAttribute("href");
    const r = await page.request.get(href);
    console.log(href, r.status(), new URL(r.url()).pathname);
    expect(r.ok()).toBe(true);
    if (href.includes("template="))
      expect(new URL(r.url()).searchParams.get("next")).toBe(href);
  }
  await page.goto("/register");
  await page.getByText(/1 of 4/).waitFor();
  await page.screenshot({ path: ".env.audit/signup.png", fullPage: true });
  await expect(page.locator("form input")).toHaveCount(6);
  await page.getByRole("button", { name: /India.*91/ }).click();
  await page.getByRole("combobox").fill("+44");
  await page.getByRole("option", { name: /United Kingdom/ }).click();
  await page.locator("#mobile").fill("+14165550123");
  await expect(page.getByRole("button", { name: /Canada/ })).toBeVisible();
  console.log("PASS");
} finally {
  await browser.close();
}
