import { randomUUID, createHash } from "node:crypto";

export async function checkPaths({ account, expect, browser, users, baseURL }) {
  if (baseURL !== "http://localhost:3001") throw Error("Local browser only");
  // Keep the synthetic QA client in its own rate-limit bucket on local Supabase.
  const page = await browser.newPage({ baseURL });
  await page.route(baseURL + "/api/auth/register", (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-real-ip": "192.0.2.48" },
    }),
  );
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(new URL(r.url()).pathname);
  });
  await page
    .context()
    .addCookies([
      { name: "cs_cookie_consent", value: "necessary", url: baseURL },
    ]);
  const id = randomUUID(),
    email = id + "@example.org",
    password = id + "Aa2!";
  const otp = process.env.DEMO_OTP_CODE || process.env.AUTH_DEMO_OTP;
  await page.goto("/register");
  await page.getByText(/1 of 4/).waitFor();
  const values = {
    firstName: "Alex",
    lastName: "Taylor",
    mobile: "+919" + Date.now().toString().slice(-9),
    email,
    password,
    confirmPassword: password,
  };
  for (const [key, value] of Object.entries(values))
    await page.locator('input[name="' + key + '"]').fill(value);
  const submit = () => page.locator(".auth-submit").click();
  await page.locator('input[name="confirmPassword"]').fill("mismatch");
  await submit();
  await expect(page.getByRole("alert")).toContainText("do not match");
  await page.locator('input[name="confirmPassword"]').fill(password);
  await page.locator("#mobile").fill("123");
  await submit();
  await expect(page.getByRole("alert")).toContainText("phone number");
  await page.locator("#mobile").fill(values.mobile);
  await submit();
  for (const step of ["email", "mobile"]) {
    const first = page.getByLabel(step + " digit 1");
    await first.waitFor();
    await expect(page.getByLabel(new RegExp(step + " digit "))).toHaveCount(5);
    for (const code of ["1234", otp + "6"]) {
      const invalid = await page.request.post("/api/auth/register", {
        data: { action: step, code },
      });
      expect(invalid.status()).toBe(400);
    }
    await first.pressSequentially("00000");
    await submit();
    await page.getByRole("alert").waitFor();
    const paste = (text) =>
      first.evaluate((el, text) => {
        const data = new DataTransfer();
        data.setData("text", text);
        el.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        );
      }, text);
    await paste(otp + "6");
    await expect(first).toHaveValue("");
    await paste(otp);
    await submit();
  }
  await page.getByText(/Mobile code accepted/).waitFor();
  await submit();
  await page.waitForURL("**/login*");
  const address =
    createHash("sha256").update(email).digest("hex") + "@demo.invalid";
  const client = await import("@supabase/supabase-js").then(
    ({ createClient }) =>
      createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        { auth: { persistSession: false } },
      ),
  );
  const signed = await client.auth.signInWithPassword({
    email: address,
    password,
  });
  if (signed.data.user) users.add(signed.data.user.id);
  expect(signed.data.user?.app_metadata?.demo_email === email).toBe(true);
  const duplicate = await page.request.post("/api/auth/register", {
    headers: { "x-real-ip": "192.0.2.48" },
    data: { ...values, country: "IN", action: "start" },
  });
  expect(duplicate.status()).toBe(409);
  await page.locator("#auth-email").fill(email);
  await page.locator("#auth-password").fill(password);
  await submit();
  await page.waitForURL("**/candidate/**");
  await expect(page.locator(".cs-header-profile strong").first()).toHaveText(
    "Alex Taylor",
  );
  await expect(
    page.locator(".cs-header-profile .cs-avatar").first(),
  ).toHaveText("AT");
  const row = await client
    .from("profiles")
    .select("mobile,full_name")
    .eq("id", signed.data.user.id)
    .single();
  expect(
    row.data?.mobile === values.mobile && row.data?.full_name === "Alex Taylor",
  ).toBe(true);
  console.log("register, login, phone and name");
  await page.goto("/candidate/profile");
  await page.getByLabel("Full name", { exact: true }).fill("Alex Taylor");
  await page.getByLabel("Professional title").fill("Technical writer");
  await page.getByText("Profile saved").waitFor();
  await page.goto("/candidate/resume");
  await page.getByRole("button", { name: /Classic/ }).click();
  await page.getByText("Use saved profile").click();
  await expect(page.getByLabel("Professional title")).toHaveValue(
    "Technical writer",
  );
  console.log("profile reuse");
  await page.goto("/candidate/jobs/preferences");
  await page.getByLabel("Desired role").fill("Engineer");
  await page.getByText("Save and search").click();
  await page.locator("#board-q").waitFor();
  await expect(page.locator("#board-q")).toHaveValue("Engineer");
  console.log("jobs preferences");
  const jobs = await page.request.get("/api/jobs?country=worldwide");
  const data = await jobs.json();
  const job = data.jobs?.find((j) => j.id && (j.sourceUrl || j.applyUrl));
  if (job) {
    await page.goto("/candidate/jobs/" + encodeURIComponent(job.id));
    const link = page.getByRole("link", { name: /Apply on listing/ });
    await expect(link).toBeVisible({ timeout: 35000 });
    expect(new URL(await link.getAttribute("href")).protocol).toBe("https:");
    await page.getByRole("button", { name: /Save this job/ }).click();
    await page.getByRole("button", { name: /Saved job/ }).waitFor();
    await page.goto("/candidate/saved-jobs");
    await page.getByText(job.title, { exact: false }).first().waitFor();
    console.log("job details, https handoff, saved job");
  } else console.log("no external listing");
  expect(
    (await page.request.get("/api/admin/content")).status(),
  ).toBeGreaterThanOrEqual(401);
  const admin = await account("admin");
  await admin.page
    .context()
    .addCookies([
      { name: "cs_cookie_consent", value: "necessary", url: baseURL },
    ]);
  await admin.page.goto("/admin/content");
  await admin.page
    .getByRole("button", { name: "Templates", exact: true })
    .click();
  await expect(admin.page.locator("fieldset input[type=checkbox]")).toHaveCount(
    12,
  );
  await admin.page.goto("/admin/settings");
  await expect(admin.page.getByText("Save routing")).toBeVisible();
  console.log("admin templates and AI controls", errors);
  expect(errors).toEqual([]);
}
