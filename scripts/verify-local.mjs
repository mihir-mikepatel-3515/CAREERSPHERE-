import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";

const baseURL = "http://localhost:3000";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (url !== "http://127.0.0.1:54321" || process.env.DEMO_OTP_ENABLED !== "true" || process.env.VERCEL) {
  throw new Error("Requires disposable local Supabase with demo authentication.");
}
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, {auth:{persistSession:false}});
const browser = await chromium.launch({channel:"chrome",headless:false});
const users = new Set();
const errors = [];
async function account(role, signIn = true) {
  const email = randomUUID()+"@example.org";
  const password = randomUUID()+"Qa!";
  const admin = role === "admin";
  const address = admin ? email : createHash("sha256").update(email).digest("hex")+"@demo.invalid";
  const {data,error} = await db.auth.admin.createUser({
    email:address, password, email_confirm:true,
    app_metadata:admin ? {role} : {role,demo_email:email},
    user_metadata:{full_name:"Local QA"},
  });
  if (error) throw new Error("Cannot provision local test account.");
  const id = data.user.id;
  users.add(id);
  if (!signIn) return { email, password };
  const page = await browser.newPage({baseURL});
  page.on("pageerror", e => errors.push(e.name));
  page.setDefaultTimeout(45000);
  const r = page.request;
  const login = await r.post("/api/auth/login",{data:{email,password,role}});
  expect(login.status()).toBe(200);
  return {id,page,r,email,password};
}
try {
  if(process.argv.includes("--paths")){
    const {checkPaths}=await import("./focus-paths.mjs");
    await checkPaths({account,expect,browser,users,baseURL});
  } else if(process.argv.includes("--focus-suite")){
    const admin=await account("admin",false);
    process.env.E2E_ADMIN_EMAIL=admin.email;
    process.env.E2E_ADMIN_PASSWORD=admin.password;
    runBrowserSuite(await account("member",false));
  } else if(process.argv.includes("--focus")){
    const {focus}=await import("./focus-check.mjs");
    await focus({account,expect,errors,baseURL,db});
  } else if (process.argv.includes("--engines") && !process.argv.includes("--suite")) {
    runBrowserSuite(await account("member", false));
  } else if (process.argv.includes("--matrix")) {
    const { matrix } = await import("./local-matrix.mjs");
    await matrix({account,baseURL});
  } else if (process.argv.includes("--audit")) {
    const { audit } = await import("./audit-browser.mjs");
    await audit({account,browser,baseURL,errors,expect});
  } else await verifyFlows();
} finally {
  await browser.close();
  for(const id of users) {
    const result = await db.auth.admin.deleteUser(id);
    if (result.error) throw new Error("Disposable account cleanup failed.");
  }
}

async function verifyFlows() {
  const {page,r,id,email,password} = await account("member");
  const admin = await account("admin");
  const detail = "/api/admin/users?id="+id;
  expect((await r.get(detail)).status()).toBe(403);
  expect((await r.put("/api/admin/settings",{data:{}})).status()).toBe(403);
  expect((await admin.r.patch("/api/admin/users/"+id,{data:{emailVerified:true}})).status()).toBe(403);
  expect((await r.patch("/api/auth/account",{data:{role:"admin"}})).status()).toBe(403);
  const profile = {
    personalInfo:{fullName:"Local QA",email,location:"Surat",mobile:"+919000000001"},
    professionalHeadline:"Web developer", professionalSummary:"I build accessible tools.",
    education:[{degree:"BSc",institution:"Local University"}],
    technicalSkills:["React","JavaScript","CSS"].map(skillName=>({skillName})),
    workExperience:[{company:"Example",jobTitle:"Developer"}],
    languages:[{language:"English"}],certifications:[{certificateName:"QA"}],
  };
  const seeded = await db.from("user_data").upsert({user_id:id,data_key:"careersphere-profile-"+id,data:profile});
  expect(seeded.error).toBeNull();
  const board = await (await r.get("/api/job-board")).json();
  const job = board.jobs[0];
  expect(job?.id).toBeTruthy();
  const open = async path => {
    const res = await page.goto(path,{waitUntil:"domcontentloaded"});
    expect(res.status()).toBe(200);
  };
  await open("/candidate/saved-searches");
  await page.getByRole("button",{name:/necessary only/i}).click();
  const studio = path => open("/candidate/"+path+"?jobId="+job.id);
  await studio("cv");
  const summary = page.getByLabel("Tailored CV summary");
  await summary.fill("Local academic summary");
  await page.getByRole("button",{name:"Save CV for this job"}).click();
  await expect(page.getByRole("button",{name:"Version saved"})).toBeVisible();
  await studio("resume");
  const activity = async () => (await (await admin.r.get(detail)).json()).user?.activity;
  await expect.poll(async () => (await activity())?.["Résumés"],{timeout:30000}).toBeGreaterThan(0);
  await studio("cover-letters");
  const title = page.locator("#cl-title");
  await title.fill("QA letter version");
  await expect.poll(async () => {
    const row = await db.from("user_data").select("data").eq("user_id",id).eq("data_key","careersphere-cover-letters-"+id).maybeSingle();
    return row.data?.data?.some(item=>item.linkedJobId===job.id && item.title==="QA letter version");
  },{timeout:20000}).toBe(true);
  await page.reload();
  await expect(title).toHaveValue("QA letter version",{timeout:15000});
  await studio("cv");
  await expect(summary).toHaveValue("Local academic summary",{timeout:15000});
  expect((await activity()).CVs).toBe(1);
  await admin.page.goto("/admin/users/"+id);
  await expect(admin.page.getByText("Synced workspace activity")).toBeVisible({timeout:20000});
  console.log("PASS admin restrictions, member activity, document persistence");
  await admin.page.setViewportSize({width:390,height:844});
  await admin.page.goto("/admin/jobs/sync");
  const toggle = admin.page.getByRole("button",{name:"Toggle admin menu"});
  await toggle.click();
  const selected = admin.page.locator("#admin-navigation [aria-current=page]");
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveText("Job Sync");
  await admin.page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  console.log("PASS mobile admin navigation and keyboard focus");
  const pages = await Promise.all([1,2].map(async index =>
    (await admin.r.get("/api/admin/jobs?page="+index)).json()));
  expect(pages[0].jobs.length).toBeLessThanOrEqual(40);
  expect(pages[1].jobs.some(row => pages[0].jobs.some(first => first.id === row.id))).toBe(false);
  const filtered = await (await admin.r.get("/api/admin/jobs?q=himalayas&status=active")).json();
  expect(filtered.jobs.every(row => row.status === "active")).toBe(true);

  await open("/candidate/jobs/"+job.id+"?apply=1");
  const review = page.getByRole("button",{name:/Continue to Review/});
  await review.click();
  await page.getByLabel("Insert saved cover letter").selectOption({label:"QA letter version"});
  await page.locator('input[type=url]').fill("https://example.org/portfolio");
  await page.locator('input[type=date]').fill("2030-01-01");
  await page.getByRole("checkbox",{name:/Save this application/}).check();
  const handoff = page.getByRole("link",{name:/Continue on /});
  await expect(handoff).toHaveCount(0);
  const [created] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith("/api/jobs/applications") &&
      response.request().method()==="POST"),
    page.getByRole("button",{name:"Start & Track Application"}).click(),
  ]);
  expect(created.status()).toBe(201);
  const {application} = await created.json();
  expect(application.status).toBe("started");
  expect(application.resumeId).toBeTruthy();
  expect(application.coverLetterId).toBeTruthy();
  expect(application.followUp).toBe("2030-01-01");
  await expect(handoff).toHaveAttribute("href",application.sourceUrl);
  const item = "/api/jobs/applications/"+application.id;
  const history = async () => (await (await r.get(item)).json()).application.packages;
  expect((await history())[0]).toMatchObject({revision:1,portfolio:"https://example.org/portfolio",
    letterId:application.coverLetterId,resumeId:application.resumeId,source:application.sourceUrl});
  expect((await admin.r.get(item)).status()).toBe(404);
  expect((await r.patch(item,{data:{coverLetter:"Updated introduction"}})).status()).toBe(200);
  expect((await history()).map(row=>row.revision)).toEqual([2,1]);
  await open("/candidate/applications/"+application.id);
  await expect(page.getByRole("heading",{name:"Application packages"})).toBeVisible({timeout:15000});
  console.log("PASS job search pagination, preparation, handoff URL, version history and isolation");

  if (process.argv.includes("--suite")) runBrowserSuite({email,password});
  const bucket = db.storage.from("candidate-resumes");
  const path = id+"/qa.pdf";
  try {
    const file = await bucket.upload(path,Buffer.from("%PDF-1.4\n%%EOF"),{contentType:"application/pdf"});
    expect(file.error).toBeNull();
    expect((await r.delete("/api/auth/account",{data:{confirmation:"DELETE"}})).status()).toBe(200);
    users.delete(id);
    expect((await r.get("/api/auth/me")).status()).toBe(401);
    expect((await bucket.list(id)).data).toEqual([]);
  } finally {
    await bucket.remove([path]);
  }
  expect(errors).toEqual([]);
  console.log("PASS storage cleanup, deletion, session invalidation and page exceptions");
}

function runBrowserSuite({email,password}) {
  const config = process.argv.includes("--engines") ? ["--config=scripts/local-engines.config.mjs"] : [];
  const run = spawnSync("npm",["run","test:e2e","--",...config,"--workers=1","--trace=off","--timeout=120000"],{
    env:{...process.env,PW_HEADED_CHROME:"1",E2E_BASE_URL:baseURL,E2E_CANDIDATE_EMAIL:email,E2E_CANDIDATE_PASSWORD:password},
    stdio:"inherit",
  });
  expect(run.status).toBe(0);
}
