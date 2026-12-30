import { test, expect } from "@playwright/test";

test("Gujarat, manual city, radius and statewide reset", async ({ page, context, baseURL }) => {
  test.skip(baseURL !== "http://localhost:3001" || process.env.PW_HEADED_CHROME !== "1", "Local visible Chrome only");
  test.setTimeout(100000);
  await context.setGeolocation({ latitude: 23.03, longitude: 72.57 });
  await context.grantPermissions(["geolocation"]);
  await page.goto("/jobs");
  await page.getByRole("button",{name:/necessary only/i}).click();
  const button=name=>page.getByRole("button",{name,exact:true}).first();
  const cards=page.locator('main div[role="button"][tabindex="0"]');
  const radius=page.getByLabel("Search radius");
  for (const [label, host] of [["Naukri", "www.naukri.com"], ["Upwork", "www.upwork.com"], ["Freelancer", "www.freelancer.com"]]) {
    const link = page.getByRole("link", { name: "Search " + label, exact: true });
    await expect(link).toHaveAttribute("rel", /noopener/);
    expect(new URL(await link.getAttribute("href")).origin).toBe("https://" + host);
  }
  await expect(button("Gujarat")).toHaveAttribute("aria-pressed","true");
  await expect(radius).toHaveCount(0);
  await expect(cards.first()).toContainText("Gujarat",{timeout:15000});
  await cards.first().focus();
  await page.keyboard.press("Enter");
  const details=page.getByRole("dialog",{name:"Selected job details"});
  await expect(details).toBeVisible();
  await expect(details.getByRole("heading",{name:"Job Overview"})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  const location=page.getByRole("combobox",{name:"Job location"});
  await location.fill("Ahmed");
  await page.getByRole("listbox").getByRole("option",{name:/Ahmedabad/}).first().click();
  await button("Find Jobs").click();
  await expect(cards.first()).toContainText("Ahmedabad",{timeout:10000});
  for(const text of await cards.allTextContents())expect(text).toContain("Ahmedabad");
  await button("Use My Location").click();
  await expect(radius).toHaveValue("25",{timeout:15000});
  const result=page.waitForResponse(r=>r.url().endsWith("/api/job-board") && r.request().postDataJSON()?.radiusKm==="5");
  await radius.selectOption("5");
  const {jobs}=await (await result).json();
  expect(jobs.length).toBeGreaterThan(0);
  for(const [i,job] of jobs.entries()){
    expect(job.distanceKm).toBeLessThanOrEqual(5);
    expect(job.distanceKm).toBeGreaterThanOrEqual(jobs[i-1]?.distanceKm||0);
  }
  await button("Gujarat").click();
  await expect(radius).toHaveCount(0);
  await expect(location).toHaveValue("");
  await expect(page.getByLabel("Sort jobs")).toHaveValue("relevance");
});
