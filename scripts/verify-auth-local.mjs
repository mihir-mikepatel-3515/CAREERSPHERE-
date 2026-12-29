import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { getSupabaseServerConfig } from "../src/lib/supabase/server-config.mjs";
import { getSupabasePublicConfig } from "../src/lib/supabase/config.mjs";

const baseURL = "http://localhost:3000";
const config = getSupabaseServerConfig();
if (config?.url !== "http://127.0.0.1:54321" || process.env.DEMO_OTP_ENABLED !== "true" || process.env.VERCEL) {
  throw new Error("Requires disposable local Supabase and local demo registration.");
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(config.url, config.key, options);
const other = createClient(config.url, config.key, options);
const guest = createClient(config.url, getSupabasePublicConfig().key, options);
const params = {
  p_key_hash: createHash("sha256").update(randomUUID()).digest("hex"),
  p_limit: 3, p_window_seconds: 3,
};
const consume = client => client.rpc("consume_api_rate_limit", params);
expect((await consume(guest)).error).toBeTruthy();
const calls = await Promise.all(Array.from({length: 8}, (_,i) => consume(i%2 ? db : other)));
expect(calls.every(c => !c.error)).toBe(true);
expect(calls.filter(c => c.data[0].allowed)).toHaveLength(3);
await delay(3200);
expect((await consume(other)).data[0].allowed).toBe(true);
console.log("PASS RPC permissions, concurrency, shared state and expiry");

const browser = await chromium.launch({ channel: "chrome", headless: false });
const errors = [];
function watch(page) {
  page.on("pageerror", e => errors.push(e.name));
  page.on("response", r => { if (r.status() >= 500) errors.push(r.status()); });
  page.on("console", m => {
    if (m.type() === "error" && !/Failed to load resource.*(401|403|429)/.test(m.text())) errors.push("console");
  });
}
async function visit(page, path) {
  await page.goto(path, { timeout: 75000 });
  await page.getByRole("button",{name:/necessary only/i}).first().click({timeout:2500}).catch(()=>{});
}
const password = () => "Qa7!" + randomUUID();
const email = () => "auth-" + randomUUID() + "@example.org";
const submit = p => p.locator("form .auth-submit:visible").click();
try {
  if (!process.argv.includes("--member-only")) {
    const p = await browser.newPage({baseURL, viewport:{width:1440,height:900}});
    watch(p);
    const admin = {email:email(),password:password()};
    const fixture = await db.auth.admin.createUser({...admin, email_confirm:true, app_metadata:{role:"admin"}});
    expect(!fixture.error && fixture.data.user?.app_metadata.role === "admin").toBe(true);
    await visit(p,"/admin/dashboard");
    await p.waitForURL("**/admin/login");
    for (const [theme,width] of [["dark",390],["light",1440]]) {
      await p.setViewportSize({width,height:844});
      await p.evaluate(value=>localStorage.setItem("cs_theme",value),theme);
      await p.reload();
      await expect(p.locator("html")).toHaveAttribute("data-theme",theme);
      await expect(p.locator("#admin-email")).toBeVisible();
      expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await p.locator("#admin-email").fill(admin.email);
    await p.getByText("Show password",{exact:true}).click();
    await expect(p.locator("#admin-passcode")).toHaveAttribute("type","text");
    await p.getByText("Hide password",{exact:true}).click();
    await p.locator("#admin-passcode").fill(password());
    const invalid = p.waitForResponse(r=>r.url().endsWith("/api/auth/login"));
    await submit(p);
    expect((await invalid).status()).toBe(401);
    await expect(p.locator("#admin-error")).toBeVisible();
    await expect(p.locator(".auth-submit:visible")).toBeEnabled();
    await p.locator("#admin-passcode").fill(admin.password);
    let attempts = 0;
    p.on("request", r=>{if(r.url().endsWith("/api/auth/login")) attempts++;});
    await p.locator(".auth-submit:visible").evaluate(b=>{b.click();b.click();});
    await p.waitForURL("**/admin/dashboard",{timeout:60000});
    expect(attempts).toBe(1);
    await p.reload();
    const logout = p.getByRole("button", { name: "Logout", exact: true });
    await expect(logout).toBeVisible({timeout:30000});
    expect((await p.request.get("/api/admin/content")).status()).toBe(200);
    const cookie = (await p.context().cookies()).find(c=>c.name==="cs_admin_session");
    expect(Boolean(cookie?.httpOnly && cookie?.sameSite==="Lax")).toBe(true);
    await logout.click();
    await p.waitForURL("**/admin/login");
    expect((await p.request.get("/api/admin/content")).status()).toBe(401);
    await p.context().addCookies([{...cookie,expires:Math.floor(Date.now()/1000)+1}]);
    await delay(1600);
    await p.goto("/admin/dashboard");
    await p.waitForURL("**/admin/login");
    console.log("PASS admin UI, duplicate submit, invalid credentials, refresh, logout, browser expiry, light/dark, mobile");
  }
  const q = await browser.newPage({baseURL});
  watch(q);
  const member = {email:email(),password:password()};
  const r = q.request;
  expect((await (await r.get("/api/auth/register")).json()).demo).toBe(true);
  const details = {...member, confirmPassword:member.password, firstName:"Test", lastName:"Candidate", country:"IN", mobile:"98"+String(Date.now()).slice(-8)};
  for(const action of ["start","email","mobile","create"]) {
    const response = await r.post("/api/auth/register",{data:{...details,action,code:"12345"}});
    expect(response.status(),action).toBe(200);
  }
  console.log("PASS registration and demo OTP");
  await r.post("/api/auth/logout");
  await visit(q,"/forgot-password");
  await q.locator("#recover-email").fill(member.email);
  await submit(q);
  for(const [i,n] of [..."12345"].entries()) await q.locator('input[inputmode=numeric]').nth(i).fill(n);
  await submit(q);
  await q.waitForURL("**/reset-password*",{timeout:30000});
  const next = password();
  await q.locator("#reset-pw-new").fill(next);
  await q.locator("#reset-pw-confirm").fill(next);
  await submit(q);
  await q.waitForURL("**/login");
  expect((await r.post("/api/auth/login",{data:member})).status()).toBe(401);
  await q.locator("#auth-email").fill(member.email);
  await q.locator("#auth-password").fill(next);
  await submit(q);
  await q.waitForURL("**/candidate/**",{timeout:60000});
  expect((await r.get("/api/admin/content")).status()).toBe(401);
  await q.goto("/admin/dashboard");
  await q.waitForURL("**/admin/login");
  console.log("PASS forgot/reset, old password rejected, member sign-in and admin isolation");
  for (const [path,data,limit] of [
    ["/api/profile/extract",{description:"Skills: Python, SQL",provider:"rules"},10],
    ["/api/resume/assist",{summary:"i make websites and fix bugs",action:"Improve Text",provider:"rules"},20],
  ]) {
    const ok = await r.post(path,{data});
    expect(ok.status(),path).toBe(200);
    // Exercise the real limiter without making additional generation calls.
    for(let i=1;i<limit;i++) expect((await r.post(path,{data:{}})).status()).toBe(400);
    const denied = await r.post(path,{data});
    expect(denied.status()).toBe(429);
    expect(Number(denied.headers()["retry-after"])).toBeGreaterThan(0);
    console.log("PASS",path,"and HTTP 429");
  }
  console.log("Unexpected browser errors",errors.length);
  expect(errors).toEqual([]);
} finally { await browser.close(); }
