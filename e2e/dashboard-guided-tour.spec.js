import { randomUUID } from "node:crypto";
import { expect as playwrightExpect, test } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const localUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const localKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const adminKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

const expect = playwrightExpect.configure({ timeout: 25000 });

test.use({ channel: "chrome", headless: process.env.PW_HEADED_CHROME === "1" ? false : Boolean(process.env.CI) });

test("dashboard tour stays interactive and saves each candidate's outcome", async ({ browser, baseURL }) => {
  test.skip(localUrl !== "http://127.0.0.1:54321" || !localKey || !adminKey, "Requires the isolated local Supabase credentials");
  test.setTimeout(360000);
  expect(baseURL).toBe("http://localhost:3001");

  const db = createClient(localUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ids = [];
  const contexts = [];
  const errors = [];

  async function newMember() {
    const email = `tour-qa-${randomUUID()}@example.com`;
    const password = `${randomUUID()}-Aa9!`;
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: "Tour QA" },
    });
    if (error) throw new Error(`Unable to create local tour QA user (${error.status ?? error.name}, ${error.code ?? "no code"})`);
    ids.push(data.user.id);
    return { id: data.user.id, email, password };
  }

  async function openDashboard(member, options = {}, path = "/candidate/dashboard") {
    const context = await browser.newContext({ baseURL, ...options });
    contexts.push(context);
    if (options.colorScheme === "dark") await context.addInitScript(() => localStorage.setItem("cs_theme", "dark"));
    const cookies = new Map();
    const auth = createServerClient(localUrl, localKey, {
      cookies: {
        getAll: () => [...cookies.values()],
        setAll: entries => entries.forEach(cookie => cookies.set(cookie.name, cookie)),
      },
    });
    const { error } = await auth.auth.signInWithPassword(member);
    if (error) throw new Error("Local tour candidate sign-in failed");
    await context.addCookies([
      ...[...cookies.values()].map(({ name, value }) => ({ name, value, url: baseURL })),
      {name:"cs_cookie_consent",value:"necessary",url:baseURL},
    ]);
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && /hydration|did not match|server rendered/i.test(message.text())) {
        errors.push(message.text());
      }
    });
    await page.goto(path, { waitUntil: "domcontentloaded", timeout: 90000 });
    if (new URL(page.url()).pathname === "/login") {
      await page.goto(path, { waitUntil: "domcontentloaded", timeout: 90000 });
    }
    await expect(page.getByRole("button", { name: "Guided Tour", exact: true })).toBeVisible({ timeout: 90000 });
    return { page, context };
  }

  async function readOutcome(id) {
    const { data, error } = await db.from("user_data").select("data")
      .eq("user_id", id).eq("data_key", `careersphere-onboarding-${id}`).maybeSingle();
    if (error) throw new Error("Unable to read local tour result");
    return data?.data;
  }

  try {
    const member = await newMember();
    const { page, context } = await openDashboard(member, { viewport: { width: 1366, height: 900 } });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("dialog", { name: "Welcome to CareerSphere" }).getByRole("button", { name: "Skip Setup" }).click();
    await expect(page.getByRole("dialog", { name: "Master Profile" })).toBeVisible();
    await page.getByRole("button", { name: "Next →", exact: true }).click();
    const composerTour = page.getByRole("dialog", { name: "AI Quick Entry / Upload Resume" });
    await expect(composerTour).toBeVisible();
    await expect(page.getByRole("progressbar", {name:"Guided tour progress"})).toHaveAttribute("aria-valuenow","2");
    await expect(page.locator(".tg-backdrop")).toHaveCSS("pointer-events","none");
    await expect(page.locator(".tg-backdrop")).toHaveCount(1);

    const textarea = page.getByRole("textbox", { name: "Career information" });
    await textarea.click();
    await textarea.pressSequentially("Front end developer");
    await textarea.press(process.platform === "darwin" ? "Meta+ArrowLeft" : "Home");
    await textarea.press("Shift+ArrowRight");
    await expect.poll(() => textarea.evaluate(el => el.selectionEnd - el.selectionStart)).toBe(1);
    await textarea.press("ControlOrMeta+A");
    await page.evaluate(() => navigator.clipboard.writeText("Pasted dashboard draft"));
    await textarea.press("ControlOrMeta+V");
    await expect(textarea).toHaveValue("Pasted dashboard draft");
    await textarea.press("Escape");
    await expect(composerTour).toBeVisible();

    await page.getByRole("button", { name: "AI Agent", exact: true }).click();
    const provider = page.getByRole("listbox", { name: "AI Agent" });
    await expect(provider).toBeVisible();
    await provider.getByRole("option").first().click();
    await expect(provider).toBeHidden();

    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Attach File", exact: true }).click();
    await (await chooser).setFiles({ name: "tour-qa.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic resume attachment") });
    await expect(page.getByRole("button", { name: "Remove tour-qa.txt" })).toBeVisible();

    const cdp = await context.newCDPSession(page);
    await cdp.send("Browser.setPermission", { permission: { name: "microphone" }, setting: "denied", origin: baseURL });
    await page.getByRole("button", { name: /^Voice Input \(/ }).click();
    await expect(page.getByText(/Microphone access denied/)).toBeVisible({ timeout: 15000 });
    await expect(composerTour).toBeVisible();

    await composerTour.getByRole("button", { name: "Next →", exact: true }).click();
    const resumeTour = page.getByRole("dialog", { name: "Resume Builder" });
    await expect(resumeTour).toBeVisible();
    await resumeTour.getByRole("button", { name: "Previous" }).click();
    await expect(composerTour).toBeVisible();
    await expect(textarea).toHaveValue("Pasted dashboard draft");
    await page.getByRole("button", { name: "Remove tour-qa.txt" }).click();
    await expect(page.getByRole("button", { name: "Remove tour-qa.txt" })).toBeHidden();
    await composerTour.getByRole("button",{name:"Restart Tour"}).click();
    await expect(page.getByRole("dialog",{name:"Master Profile"})).toBeVisible();
    await page.getByRole("button",{name:"Next →",exact:true}).click();
    await expect(textarea).toHaveValue("Pasted dashboard draft");
    for (const heading of ["Resume Builder", "Cover Letters", "Online Portfolio", "Jobs"]) {
      await page.getByRole("button", { name: "Next →", exact: true }).click();
      await expect(page.getByRole("dialog", { name: heading })).toBeVisible();
    }
    await page.getByRole("button", { name: "Finish", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Jobs" })).toBeHidden();
    await expect.poll(() => readOutcome(member.id)).toMatchObject({ tour_completed: true, tour_skipped: false });
    await expect(page.locator(".tg-dialog, .tg-backdrop")).toHaveCount(0);

    const secondMember = await newMember();
    const { page: phone } = await openDashboard(secondMember, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", colorScheme: "dark",
    });
    await phone.getByRole("dialog", { name: "Welcome to CareerSphere" }).getByRole("button", { name: "Skip Setup" }).click();
    await expect(phone.getByRole("dialog", { name: "Master Profile" })).toBeVisible();
    await phone.getByRole("button", { name: "Close Guided Tour" }).click();
    await phone.goto("/candidate/dashboard?replayTour=1", { waitUntil: "domcontentloaded" });
    await expect(phone.getByRole("dialog", { name: "Master Profile" })).toBeVisible();
    await expect(phone.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(phone).not.toHaveURL(/replayTour/);
    expect(await phone.locator(".tg-backdrop").evaluate(el => getComputedStyle(el).transitionDuration)).toBe("0s");
    await phone.getByRole("button", { name: "Next →", exact: true }).click();
    await phone.getByRole("textbox", { name: "Career information" }).click();
    await phone.getByRole("textbox", { name: "Career information" }).fill("Mobile dashboard draft");
    await expect(phone.getByRole("dialog", { name: "AI Quick Entry / Upload Resume" })).toBeVisible();
    await expect(phone.getByRole("textbox", { name: "Career information" })).toHaveValue("Mobile dashboard draft");
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await phone.getByRole("button", { name: "Skip Tour" }).click();
    await expect.poll(() => readOutcome(secondMember.id)).toMatchObject({ tour_completed: false, tour_skipped: true });
    await expect.poll(() => readOutcome(member.id)).toMatchObject({ tour_completed: true, tour_skipped: false });
    await expect(phone.locator(".tg-dialog, .tg-backdrop")).toHaveCount(0);

    const { page: reopened } = await openDashboard(secondMember, { viewport: { width: 820, height: 1024 } });
    await expect(reopened.getByRole("dialog", { name: "Welcome to CareerSphere" })).toBeHidden();
    await expect(reopened.locator(".tg-dialog, .tg-backdrop")).toHaveCount(0);
    const trigger = reopened.getByRole("button", { name: "Guided Tour", exact: true });
    await trigger.click();
    await expect(reopened.getByRole("dialog", { name: "Master Profile" })).toBeVisible();
    await reopened.getByRole("button", { name: "Close Guided Tour" }).click();
    await expect(trigger).toBeFocused();
    await expect(reopened.locator(".tg-dialog, .tg-backdrop")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await Promise.allSettled(contexts.map(context => context.close()));
    for (const id of ids) {
      const { error } = await db.auth.admin.deleteUser(id);
      if (error) throw new Error("Unable to clean up a local tour QA user");
    }
  }
});
