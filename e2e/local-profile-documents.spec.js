import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// Opt in because this test registers two disposable local accounts and requires Chrome.
const localOrigins = ["http://localhost:3001"];
test.use({ trace: "off", video: "off", screenshot: "off" });

async function register(api) {
  expect((await (await api.get("/api/auth/register")).json()).demo).toBe(true);
  const email = `fixture-${randomUUID()}@example.com`;
  const password = "Za3!" + randomUUID();
  const data = {
    firstName: "Test", lastName: "Candidate", country: "IN",
    mobile: "98" + String(Date.now()).slice(-8), email, password, confirmPassword: password,
  };
  for (const action of ["start", "email", "mobile", "create"]) {
    const response = await api.post("/api/auth/register", { data: { ...data, action, code: "12345" } });
    expect(response.status(), action).toBe(200);
  }
  const login = await api.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  return { id: (await login.json()).user.id, email, mobile: data.mobile };
}

test("local review, saved resume and CV, private PDF downloads", async ({ page, browser, baseURL }) => {
  test.skip(process.env.E2E_LOCAL_DOCUMENTS !== "1", "Requires disposable local registration and visible Chrome");
  test.setTimeout(300000);
  expect(localOrigins).toContain(baseURL);
  expect(process.env.PW_HEADED_CHROME).toBe("1");
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
  const api = page.request;
  const { id, email, mobile } = await register(api);
  const profileKey = "careersphere-profile-" + id;
  async function read(key) {
    const response = await api.get("/api/user-data");
    expect(response.status()).toBe(200);
    return (await response.json()).rows.find(row => row.data_key === key)?.data;
  }
  await page.goto("/candidate/dashboard");
  await page.getByRole("button",{name:/necessary only/i}).click({timeout:4000}).catch(()=>{});
  await page.getByText("Skip Setup",{exact:true}).click();
  await page.getByText("Skip Tour",{exact:true}).click();
  const sidebar = page.getByRole("navigation", { name: "Candidate workspace" });
  await expect(sidebar.getByRole("link", { name: "Jobs", exact: true })).toHaveCount(1);
  await expect(sidebar.getByRole("link", { name: /Master Profile|Saved Jobs|Applications/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Complete Master Profile/ }).first()).toBeVisible();
  const input = page.getByLabel("Career information");
  await expect(input).toBeVisible();
  await expect(page.getByText(/Share career details/)).toHaveCount(0);
  const missing = page.getByText("Check Missing Info", { exact: true });
  await expect(missing).toHaveCount(0);
  await page.route("**/api/profile/extract",route=>route.continue({
    postData:JSON.stringify({...route.request().postDataJSON(),provider:"rules"})
  }));
  await input.fill("Professional headline: Software Engineer\nSkills: Python, JavaScript, SQL\nI work as a Software Engineer at Example Labs since 2022.");
  await page.getByRole("button", { name: "Extract & Review", exact: true }).click();
  const approval=page.getByRole("dialog",{name:/Review & Approve/});
  await expect(approval.getByRole("textbox",{name:/Company Name/})).toHaveValue("Example Labs",{timeout:60000});
  await expect(page.locator("main")).not.toContainText(/jobTitle|skillName|[{}]/);
  const approve = approval.getByRole("button", { name: /^Approve All \(/ });
  let saves = 0;
  page.on("request", request => {
    if (request.method() === "POST" && request.url() === baseURL + "/api/profile/review" &&
        request.postDataJSON().approve) saves++;
  });
  await approve.evaluate(button => { button.click(); button.click(); });
  await expect(page.getByText(/Your Master Profile has been updated successfully/).first()).toBeVisible({ timeout: 45000 });
  const profile = await read(profileKey);
  expect(saves).toBe(1);
  expect(profile.technicalSkills.map(s => s.skillName).sort()).toEqual(["JavaScript", "Python", "SQL"]);
  expect(profile.workExperience).toHaveLength(1);
  await page.goto("/candidate/dashboard");
  await expect(sidebar).toBeVisible({ timeout: 30000 });
  await expect(missing).toBeVisible();
  Object.assign(profile, {
    personalInfo: { fullName: "Test Candidate", email, mobile, location: "Delhi" },
    professionalSummary: "Building websites",
    education: [{ degree: "BSc", institution: "Example College" }],
    publicationsResearch: Array.from({ length: 42 }, (_, index) => ({
      title: "Research paper " + (index + 1), publisher: "Test Journal",
      description: "An extended study of accessible application design, testing methods and reproducible analysis for mobile and desktop interfaces.",
    })),
  });
  expect((await api.put("/api/user-data", { data: { key: profileKey, value: profile } })).status()).toBe(200);
  for (const kind of ["resume","cv"]) {
    await page.goto("/candidate/" + kind);
    const choices=page.getByRole("button",{name:"Use This Template",exact:true});
    await choices.first().evaluate(button=>button.closest("article").scrollIntoView());
    await choices.first().locator("xpath=ancestor::article").hover();
    await choices.first().click();
    const title = page.getByLabel("Document name");
    const name = page.getByLabel("Full name", { exact: true });
    await expect(name).toHaveValue("Test Candidate");
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByRole("button", { name: "AI Improve", exact: true })).toBeVisible();
    const originalTitle = await title.inputValue();
    await title.fill("Recovery check");
    await page.getByText("Version history", {exact:true}).click();
    page.once("dialog",dialog=>dialog.accept());
    await page.getByRole("button",{name:/^Restore 1 ·/}).click();
    await expect(title).toHaveValue(originalTitle);
    await title.fill("Synthetic " + kind);
    await name.fill("Edited Candidate");
    await expect(page.getByLabel("Live preview", { exact: true })).toContainText(/Edited\s*Candidate/i);
    if (kind === "resume") {
      await page.getByRole("button", { name: "Update from chat" }).click();
      const dialog = page.getByRole("dialog", { name: "Profile update" });
      await dialog.getByText("Maximize", { exact: true }).click();
      await dialog.getByText("Restore", { exact: true }).click();
      await dialog.getByLabel("Career information").fill("Skills: Python, SQL, TypeScript");
      await dialog.getByRole("button", { name: "Extract & Review", exact: true }).click();
      await expect(dialog.locator("article")).toHaveCount(1, { timeout: 60000 });
      await dialog.getByText("Approve All", { exact: true }).click();
      await expect(dialog.getByText(/Your Master Profile has been updated successfully/)).toBeVisible({ timeout: 45000 });
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
      await expect(name).toHaveValue("Edited Candidate");
    }
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await page.getByText("Change template", { exact: true }).click();
    await choices.nth(1).locator("xpath=ancestor::article").hover();
    await choices.nth(1).click();
    await page.getByText("Saved", { exact: true }).waitFor();
    await page.reload();
    await expect(sidebar).toBeVisible({ timeout: 30000 });
    await expect(title).toHaveValue("Synthetic " + kind);
    await expect(name).toHaveValue("Edited Candidate");
    await page.getByRole("button", { name: "Preview", exact: true }).first().click();
    await page.getByRole("button", { name: "Full screen", exact: true }).click();
    const preview = page.getByRole("dialog", { name: "Full screen preview" });
    await expect(preview).toContainText(/TypeScript/i);
    await preview.getByText("Restore", { exact: true }).click();
    await page.getByRole("button", { name: "Full screen", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(preview).not.toBeVisible();
    await page.getByRole("button", { name: "Full screen", exact: true }).click();
    await preview.click({ position: { x: 5, y: 5 } });
    await expect(preview).not.toBeVisible();
    const word = page.waitForEvent("download");
    await page.getByRole("button", {name:"Download Word",exact:true}).click();
    const docx = await word;
    expect(docx.suggestedFilename()).toMatch(/\.docx$/);
    const bytes = await readFile(await docx.path());
    expect(bytes.subarray(0,2).toString()).toBe("PK");
    expect(bytes.toString()).toContain("Edited Candidate");
    if(process.env.E2E_KEEP_LOCAL_EXPORTS==="1") await docx.saveAs(test.info().outputPath(kind+".docx"));
    await page.getByRole("button", { name: "Download PDF", exact: true }).click();
    const review = page.getByRole("dialog", { name: /Data Mismatch Found/ });
    const confirm = review.getByRole("button", { name: "Confirm Selected & Continue" });
    await expect(confirm).toBeDisabled();
    const identity = review.locator("article").filter({ hasText: "Full Name" });
    await expect(identity).toContainText("Test Candidate");
    await expect(identity).toContainText("Edited Candidate");
    await identity.getByRole("button", { name: "Use New" }).click();
    const download = page.waitForEvent("download", { timeout: 45000 });
    await confirm.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(kind === "cv" ? "Edited_Candidate_CV.pdf" : "Edited_Candidate_Resume.pdf");
    if (process.env.E2E_KEEP_LOCAL_EXPORTS === "1") await file.saveAs(test.info().outputPath(kind + ".pdf"));
    const pdf = (await readFile(await file.path())).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    const pages = pdf.match(/\/Type\s*\/Page\b/g) || [];
    if (kind === "cv") expect(pages.length).toBeGreaterThan(1);
    else expect(pages).toHaveLength(1);
  }
  const documents = (await read("careersphere-resumes-" + id)).resumes;
  expect(documents).toHaveLength(2);
  await page.goto("/candidate/dashboard");
  await expect(page.getByRole("link", { name: /Match a cover letter|New Resume/ }).first()).toBeVisible();
  await sidebar.getByRole("link", { name: "Jobs", exact: true }).click();
  await expect(page).toHaveURL(/\/candidate\/jobs(?:\?|$)/, { timeout: 30000 });
  const jobs = page.getByRole("navigation", { name: "Jobs", exact: true });
  await expect(jobs.getByRole("link")).toHaveCount(3, { timeout: 30000 });
  await jobs.getByText("Saved Jobs", { exact: true }).click();
  await expect(page.getByText("Keep your shortlist here")).toBeVisible({ timeout: 30000 });
  await jobs.getByText("Applications", { exact: true }).click();
  await expect(page.getByText("Track your applications", { exact: true })).toBeVisible({ timeout: 30000 });
  const other = await browser.newContext({ baseURL });
  try {
    await register(other.request);
    const rows = (await (await other.request.get("/api/user-data")).json()).rows;
    expect(rows.some(row => row.data_key.endsWith(id))).toBe(false);
    const response = await other.request.put("/api/user-data", {
      data: { key: "careersphere-resumes-" + id, value: { resumes: [] } },
    });
    expect(response.status()).toBe(403);
  } finally {
    await other.close();
  }
});
