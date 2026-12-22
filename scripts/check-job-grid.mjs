import { chromium, firefox, webkit, expect } from "@playwright/test";

for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
  try {
    const page = await browser.newPage({ baseURL: "http://localhost:3001" });
    await page.goto("/jobs");
    const cards = page.locator("article.cs-panel");
    await cards.nth(2).waitFor();
    for (const [width, columns] of [[1440,3], [1100,3], [768,2], [390,1]]) {
      await page.setViewportSize({ width, height: 850 });
      const layout = await cards.evaluateAll(items => ({
        columns: items.filter(card => card.offsetTop === items[0].offsetTop).length,
        clipped: items.some(card => card.scrollWidth > card.clientWidth + 1),
        overflow: document.documentElement.scrollWidth > innerWidth,
      }));
      expect(layout).toEqual({ columns, clipped: false, overflow: false });
    }
    const card = cards.filter({has: page.getByRole("link", {name: /^Original listing/})}).first();
    const source = await card.getByRole("link", {name: /^Original listing/}).getAttribute("href");
    expect(new URL(source).protocol).toBe("https:");
    const details = await card.getByText("View Details").getAttribute("href");
    const prepare = await card.getByText("Prepare application").getAttribute("href");
    expect(prepare.split("?")[0]).toBe(details.split("?")[0]);
    expect(prepare).toContain("apply=1");
    const title = await card.locator("h2").innerText();
    await page.goto(details);
    await expect(page.locator("h1").first()).toContainText(title);
    console.log(engine.name(), "passed");
  } finally {
    await browser.close();
  }
}
