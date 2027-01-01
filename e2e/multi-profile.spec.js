import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const localUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const localKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const adminKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

test.use({
  channel: "chrome",
  headless: process.env.PW_HEADED_CHROME === "1" ? false : Boolean(process.env.CI),
  launchOptions: process.env.PW_HEADED_CHROME === "1" ? { slowMo: 300 } : undefined,
});

test("multi-profile career workspace end-to-end CRUD, switching, security, and responsive layout", async ({ browser, baseURL }) => {
  test.skip(localUrl !== "http://127.0.0.1:54321" || !localKey || !adminKey, "Requires local disposable Supabase");
  test.setTimeout(180000);
  expect(baseURL).toBe("http://localhost:3001");

  const db = createClient(localUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ids = [];
  const contexts = [];
  const pageErrors = [];

  async function makeMember(label) {
    const email = `mp-qa-${label}-${randomUUID().slice(0, 8)}@example.com`;
    const password = `MpQa!${randomUUID().slice(0, 12)}`;
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: `MP ${label}` },
    });
    if (error) throw error;
    ids.push(data.user.id);
    await db.from("profiles").upsert({ id: data.user.id, role: "member", email, full_name: `MP ${label}` });
    return { id: data.user.id, email, password };
  }

  async function signInContext(member, viewport = { width: 1440, height: 900 }) {
    const context = await browser.newContext({ baseURL, viewport });
    contexts.push(context);
    const cookies = new Map();
    const auth = createServerClient(localUrl, localKey, {
      cookies: {
        getAll: () => [...cookies.values()],
        setAll: (entries) => entries.forEach((c) => cookies.set(c.name, c)),
      },
    });
    const { error } = await auth.auth.signInWithPassword(member);
    if (error) throw error;
    await context.addCookies([...cookies.values()].map(({ name, value }) => ({ name, value, url: baseURL })));
    return context;
  }

  try {
    const userA = await makeMember("a");
    const userB = await makeMember("b");

    const ctxA = await signInContext(userA);
    const page = await ctxA.newPage();
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // 1. Dashboard 4-button header + Active Profile Card
    await page.goto("/candidate/dashboard", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Necessary only", exact: true }).click({ timeout: 2500 }).catch(() => {});
    await page.getByRole("button", { name: "Skip Setup" }).click({ timeout: 4000 }).catch(() => {});
    await page.getByRole("button", { name: "Close Guided Tour" }).click({ timeout: 4000 }).catch(() => {});

    await expect(page.getByRole("link", { name: "Edit Profile" }).first()).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole("button", { name: "Change Photo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Guided Tour" })).toBeVisible();
    await expect(page.locator('section[aria-label="Active career profile"]')).toBeVisible({ timeout: 15000 });

    // 2. Navigate to /candidate/profiles via sidebar
    await page.locator('nav[aria-label="Candidate workspace"]').getByRole("link", { name: "My Profiles" }).click();
    await expect(page).toHaveURL(/\/candidate\/profiles/, { timeout: 25000 });
    await expect(page.getByRole("heading", { name: "My Career Profiles" })).toBeVisible({ timeout: 25000 });

    // 3. Create New Profile via modal
    await page.getByRole("button", { name: "Create New Profile" }).first().click();
    await page.locator("#new-profile-name").fill("Full Stack Developer Profile");
    await page.locator("#new-profile-title").fill("Senior Full Stack Engineer");
    await page.getByRole("button", { name: "Create Profile", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Full Stack Developer Profile" })).toBeVisible({ timeout: 15000 });

    // 4. Rename Profile
    await page.getByRole("button", { name: "Actions for Full Stack Developer Profile" }).click();
    await page.getByRole("menuitem", { name: "Rename Profile" }).click();
    await page.locator("#rename-profile-name").fill("Staff Full Stack Profile");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByRole("heading", { name: "Staff Full Stack Profile" })).toBeVisible({ timeout: 15000 });

    // 5. Save Snapshot in Version History modal
    await page.getByRole("button", { name: "Actions for Staff Full Stack Profile" }).click();
    await page.getByRole("menuitem", { name: "Version History" }).click();
    await page.getByRole("button", { name: "Save Snapshot" }).click();
    await expect(page.getByText(/v1/)).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Close modal" }).click();

    // 6. Duplicate Profile
    await page.getByRole("button", { name: "Actions for Staff Full Stack Profile" }).click();
    await page.getByRole("menuitem", { name: "Duplicate Profile" }).click();
    await expect(page.getByRole("heading", { name: "Staff Full Stack Profile (Copy)" })).toBeVisible({ timeout: 15000 });

    // 7. Archive & Restore Duplicate
    await page.getByRole("button", { name: "Actions for Staff Full Stack Profile (Copy)" }).click();
    await page.getByRole("menuitem", { name: "Archive Profile" }).click();
    await page.getByRole("button", { name: "Archived", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Staff Full Stack Profile (Copy)" })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Restore Profile" }).first().click();

    // 8. Export JSON & Cross-account security check
    const listA = await (await ctxA.request.get(`${baseURL}/api/profiles`)).json();
    const staffProfile = listA.profiles.find((p) => p.profileName === "Staff Full Stack Profile");
    expect(staffProfile).toBeTruthy();

    const exportResp = await ctxA.request.get(`${baseURL}/api/profiles/${staffProfile.id}?export=1`);
    expect(exportResp.status()).toBe(200);
    expect(exportResp.headers()["content-type"]).toContain("application/json");
    const exportBody = await exportResp.json();
    expect(exportBody.profile.profileName).toBe("Staff Full Stack Profile");

    const ctxB = await signInContext(userB);
    const crossGet = await ctxB.request.get(`${baseURL}/api/profiles/${staffProfile.id}`);
    expect([403, 404]).toContain(crossGet.status());
    const crossPatch = await ctxB.request.patch(`${baseURL}/api/profiles/${staffProfile.id}`, {
      data: { action: "rename", profileName: "Hacked" },
    });
    expect([403, 404]).toContain(crossPatch.status());

    // 9. Dark mode + mobile 390px overflow check
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow390).toBeLessThanOrEqual(1);

    expect(pageErrors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    for (const id of ids) {
      await db.from("career_profiles").delete().eq("user_id", id);
      await db.from("user_preferences").delete().eq("user_id", id);
      await db.from("user_data").delete().eq("user_id", id);
      await db.from("profiles").delete().eq("id", id);
      await db.auth.admin.deleteUser(id);
    }
  }
});
