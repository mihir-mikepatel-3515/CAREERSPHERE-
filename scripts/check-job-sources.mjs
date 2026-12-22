import { chromium, expect } from "@playwright/test";

// Requires actual imported jobs. Never synthesize a result or follow the external link.
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage({baseURL:"http://localhost:3001"});
  for (const [provider,host] of [["jobicy","jobicy.com"],["jobtech","arbetsformedlingen.se"],["remotejobs","remotejobs.org"],["weworkremotely","weworkremotely.com"],["himalayas","himalayas.app"]]) {
    const response = await page.request.get("/api/job-board?source="+provider);
    expect(response.ok()).toBe(true);
    const {jobs,total} = await response.json();
    expect(jobs.length).toBeGreaterThan(0);
    expect(new Set(jobs.map(row=>row.sourceUrl)).size).toBe(jobs.length);
    for (const row of jobs) {
      expect(row.source).toBe(provider);
      expect(new URL(row.sourceUrl).origin).toBe("https://"+host);
    }
    await page.goto("/jobs?source="+provider);
    await expect(page.locator('input[list="job-sources"]')).toHaveValue(provider);
    const card = page.locator("article.cs-panel").first();
    const source = await card.getByRole("link",{name:/Original listing/}).getAttribute("href");
    expect(new URL(source).hostname).toBe(host);
    const details = await card.getByText("View Details").getAttribute("href");
    await page.goto(details);
    await expect(page.getByRole("link",{name:/Original listing/}).first()).toHaveAttribute("href",source);
    console.log(provider,total,"source and detail links passed");
  }
} finally {
  await browser.close();
}
