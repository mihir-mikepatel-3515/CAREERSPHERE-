export async function focus({ account, expect, errors, baseURL, db }) {
  const { page, id } = await account("member");
  await page
    .context()
    .addCookies([
      { name: "cs_cookie_consent", value: "necessary", url: baseURL },
    ]);
  page.on("console", (m) => {
    if (m.type() === "error") console.log("console", m.text().slice(0, 85));
  });
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(new URL(r.url()).pathname);
  });
  const goto = (path) => page.goto(path, { timeout: 90000 });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const shot = (name) =>
    page.screenshot({ path: ".env.audit/" + name + ".png" });
  const title = page.getByLabel("Full name", { exact: true });
  const sheet = page.locator(".resume-sheet:visible").first();
  await goto("/");
  await page.waitForTimeout(1600);
  await shot("home");
  await goto("/candidate/dashboard");
  await page.getByText("What would you like to do?").waitFor();
  await shot("dashboard");
  const start = Date.now();
  await page
    .getByRole("link", { name: /Create Resume/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Classic/ })
    .first()
    .click();
  await button("Start from scratch").click();
  await title.fill("Alex Morgan");
  await page.getByLabel("Professional title").fill("Research engineer");
  await shot("editor");
  await button("Continue").click();
  await page
    .getByLabel("Professional summary")
    .fill("I build software for research teams.");
  await button("Education").click();
  await button("+ Add education").click();
  await page.getByLabel("Degree").fill("BSc Physics");
  await page.getByLabel("Institution").fill("Example University");
  await button("Skills").click();
  await page.getByLabel(/Technical skills/).fill("Python, React");
  await button("Preview").click();
  await expect(sheet).toContainText(/alex morgan/i, { timeout: 30000 });
  await expect(sheet).toContainText(/Python/i);
  await shot("preview");
  const pdf = await page.pdf({
    format: "A4",
    printBackground: true,
    path: ".env.audit/sample.pdf",
  });
  console.log("resume ms", Date.now() - start, "bytes", pdf.length);
  await button("Back to editing").click();
  for (let i = 0; i < 9; i++) {
    await button("Change template").click();
    await page
      .getByRole("button", { name: /Select resume/ })
      .nth(i)
      .click();
    await button("Preview").click();
    await expect(sheet).toContainText(/Alex/i);
    await page.pdf({
      path: ".env.audit/resume-" + i + ".pdf",
      format: "A4",
      printBackground: true,
    });
    console.log("template", i, await sheet.getAttribute("class"));
    await button("Back to editing").click();
  }
  await goto("/candidate/documents");
  await page
    .getByRole("link", { name: /My Resume/ })
    .first()
    .click();
  await expect(title).toHaveValue("Alex Morgan", { timeout: 15000 });
  console.log("draft reopened");
  await page.goto("/candidate/resume?template=enhancv-classic-slate");
  await page.locator("summary").filter({ hasText: "Import existing" }).click();
  await page
    .locator("textarea")
    .first()
    .fill("My name is Alex Morgan. Skills: React and SQL.");
  await button("Analyze text").click();
  await page.getByText("Review in a new draft", { exact: false }).waitFor();
  await page.getByText("Review in a new draft", { exact: false }).click();
  await expect(title).toHaveValue("Alex Morgan");
  await button("Skills").click();
  await expect(page.getByLabel(/Technical skills/)).toHaveValue(/React/);
  console.log("import review");
  await page.evaluate((id) => {
    const key = "careersphere-resumes-" + id;
    const data = JSON.parse(localStorage.getItem(key));
    data.resumes.push({
      id: "legacy-test",
      title: "Legacy test",
      selectedTemplate: "enhancv-frame-box",
      customization: { contactName: "Dana Moss" },
    });
    localStorage.setItem(key, JSON.stringify(data));
  }, id);
  await page.waitForTimeout(1000);
  await goto("/candidate/resume?id=legacy-test");
  await expect(sheet).toContainText(/Dana/i);
  await expect(sheet).toHaveClass(/frame-box/);
  console.log("retired template rendered");
  await page.setViewportSize({ width: 390, height: 844 });
  await goto("/candidate/cv");
  await page.getByRole("button", { name: /Academic CV/ }).click();
  await button("Start from scratch").click();
  await title.fill("Sam Parker");
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await shot("mobile");
  await page
    .getByRole("combobox", { name: "Section", exact: true })
    .selectOption("6");
  await page.locator("summary").filter({ hasText: "Publication" }).click();
  await button("+ Add publication or research").click();
  await page
    .getByLabel("Title", { exact: true })
    .first()
    .fill("Quantum optics");
  for (let i = 0; i < 3; i++) {
    await button("Change template").click();
    await page
      .getByRole("button", { name: /Select CV/ })
      .nth(i)
      .click();
    await button("Preview").click();
    await expect(sheet).toContainText(/Sam/i);
    await expect(sheet).toContainText(/Quantum optics/i);
    await page.pdf({
      path: ".env.audit/cv-" + i + ".pdf",
      format: "A4",
      printBackground: true,
    });
    console.log("cv", i, "publication verified");
    await button("Back to editing").click();
  }
  const { data } = await db
    .from("user_data")
    .select("data")
    .eq("user_id", id)
    .eq("data_key", "careersphere-resumes-" + id);
  expect(data?.[0]?.data?.resumes?.length).toBe(4);
  await goto("/candidate/jobs");
  await page.locator("#board-q").waitFor();
  await page.waitForTimeout(2500);
  console.log("jobs loaded", errors);
  expect(errors).toEqual([]);
}
