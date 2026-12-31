import {randomUUID} from "node:crypto";
import {expect,test} from "@playwright/test";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";
import {recheckCorroboratedVacancy} from "../src/lib/jobs/job-corroboration.mjs";

test.use({channel:"chrome",headless:false,launchOptions:{slowMo:300}});

test("Admin corroborates a mirror against a genuine Ashby employer and retains review gates",async ({browser,baseURL}) => {
  const env = process.env;
  test.skip(baseURL !== "http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
  "Requires isolated local Supabase and the local Admin credentials.");
  test.setTimeout(140000);
  const api = createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const context = await browser.newContext({baseURL});
  context.setDefaultTimeout(12000);
  const candidate = await browser.newContext({baseURL});
  let userId;
  let employerFixtureId;
  const id = randomUUID();
  const sourceUrl = `https://www.arbeitnow.com/job-board/${id}`;
  const row = result => { if (result.error) throw new Error(result.error.message); return result.data; };
  try {
    const officialResponse = await fetch("https://api.ashbyhq.com/posting-api/job-board/openai",{
      signal:AbortSignal.timeout(15000),redirect:"error",
    });
    expect(officialResponse.ok).toBe(true);
    const board = await officialResponse.json();
    const posting = board.jobs.filter(item => item.isListed !== false && item.publishedAt &&
      item.address?.postalAddress?.addressLocality && item.address?.postalAddress?.addressCountry)
      .sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0];
    expect(posting?.jobUrl).toMatch(/^https:\/\/jobs\.ashbyhq\.com\/openai\//);
    const requisition = new URL(posting.jobUrl).pathname.split("/").at(-1);
    const official = {
      name:posting.title,company:{name:"OpenAI"},postingUrl:posting.jobUrl,applyUrl:posting.applyUrl,
      releasedDate:posting.publishedAt,location:{city:posting.address.postalAddress.addressLocality,
        country:posting.address.postalAddress.addressCountry},
    };
    const employerCatalogId = "openai:" + requisition;
    const existing = row(await api.from("jobs").select("id").eq("source","ashby").eq("external_id",employerCatalogId).maybeSingle());
    if (!existing) {
      employerFixtureId = randomUUID();
      row(await api.from("jobs").insert({
        id:employerFixtureId,title:official.name,company:official.company.name,
        source:"ashby",source_name:"Ashby",external_id:employerCatalogId,source_url:official.postingUrl,
        apply_url:official.applyUrl,canonical_url:official.applyUrl,original_posted_at:official.releasedDate,
        last_verified_at:new Date().toISOString(),verification_status:"employer",dedupe_key:"qa-employer-" + id,
      }));
    }
    const description = "Required skills: Fixture skill. Controlled mirror fixture using the original employer identity.";
    const sourceContent = {title:official.name,description,language:"en"};
    row(await api.from("jobs").insert({
      id,title:official.name,company:official.company.name,city:official.location.city,country:official.location.country,
      source:"arbeitnow",source_name:"Controlled mirror",external_id:id,source_url:sourceUrl,apply_url:sourceUrl,
      remote:false,dedupe_key:`qa-corroboration-${id}`,posted_at:new Date().toISOString(),
      verification_status:"pending",source_content:sourceContent,
    }));
    const credentials = {email:`mirror-${id}@example.com`,password:`Aa1!${id}`};
    userId = row(await api.auth.admin.createUser({...credentials,email_confirm:true})).user.id;
    const profileId = row(await api.from("career_profiles").insert({
      user_id:userId, profile_name:"Mirror QA", status:"available",
      profile_data:{professionalHeadline:official.name,technicalSkills:["Fixture skill"]},
    }).select("id").single()).id;
    row(await api.from("user_preferences").upsert({user_id:userId,active_profile_id:profileId}));
    row(await api.from("job_preferences").insert({
      user_id:userId,profile_id:profileId,preferences:{country:official.location.country,locations:[official.location.city]},
    }));
    const cookies = new Map();
    const auth = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...cookies.values()],setAll:items=>items.forEach(item=>cookies.set(item.name,item))},
    });
    row(await auth.auth.signInWithPassword(credentials));
    await candidate.addCookies([...cookies.values()].map(({name,value})=>({name,value,url:baseURL})));
    const search = "/api/job-board?" + new URLSearchParams({mode:"verified",source:"arbeitnow",
      employer:official.company.name,title:official.name});
    async function recommendation() {
      const started = performance.now();
      const request = await candidate.request.get(search);
      expect(request.status()).toBe(200);
      const body = await request.json();
      return {job:body.jobs.find(job=>job.id===id),duration:Math.round(performance.now()-started),timing:request.headers()["server-timing"]};
    }
    expect((await recommendation()).job).toBeUndefined();
    const target = "/api/admin/job-intelligence";
    expect((await context.request.post(target,{data:{action:"corroborate",jobId:id,link:official.postingUrl}})).status()).toBe(401);
    expect((await candidate.request.post(target,{data:{action:"discover-employer",jobId:id}})).status()).toBe(401);
    const login = await context.request.post("/api/auth/login",{data:{
      role:"admin",email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
    }});
    expect(login.ok()).toBe(true);
    const unsupported = await context.request.post(target,{data:{action:"corroborate",jobId:id,
      link:"https://careers.example.org/jobs/unconfigured"}});
    expect((await unsupported.json()).outcome).toBe("unsupported-link");
    const approval = {id,decision:"admin-reviewed",applicationUrl:official.applyUrl,
      publicationDate:official.releasedDate,note:"Controlled source corroboration acceptance review.",requirements:{}};
    expect((await context.request.patch(target,{data:approval})).status()).toBe(400);
    const page = await context.newPage();
    await page.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded",timeout:90000});
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await page.getByLabel("Review provider").selectOption("arbeitnow",{timeout:30000});
    const record = page.getByRole("listitem").filter({hasText:`${official.name} · ${official.company.name} · arbeitnow`}).first();
    await record.getByRole("button",{name:"Review",exact:true}).click();
    await page.getByLabel("Requisition ID").fill(requisition);
    await page.getByRole("button",{name:"Find employer postings"}).click();
    await page.getByRole("button",{name:"Use employer link"}).click();
    await expect(page.getByLabel("Official application URL")).toHaveValue(official.postingUrl);
    await page.getByRole("button",{name:"Verify employer posting"}).click();
    await expect(page.getByText(/Employer posting corroborated/)).toBeVisible({timeout:20000});
    const pending = row(await api.from("jobs").select("*").eq("id",id).single());
    expect(pending.source_url).toBe(sourceUrl);
    expect(pending.apply_url).toBe(official.applyUrl);
    expect(Date.parse(pending.original_posted_at)).toBe(Date.parse(official.releasedDate));
    expect(pending.expires_at).toBeNull();
    expect(pending.verification_status).toBe("cross-verified");
    expect(pending.requirements.requiresReview).toBe(true);
    expect((await recommendation()).job).toBeUndefined();
    expect((await context.request.patch(target,{data:{...approval,publicationDate:"2025-01-01T00:00:00.000Z"}})).status()).toBe(400);
    await page.getByRole("button",{name:"Extract requirements",exact:true}).click();
    await expect(page.getByRole("region",{name:"Requirement findings"})).toContainText("Fixture skill");
    await page.getByRole("button",{name:"Add findings to review"}).click();
    await expect(page.getByLabel("Structured requirements")).toHaveValue(/Fixture skill/);
    await page.getByLabel("Verification evidence").fill(approval.note);
    await page.getByLabel("Structured requirements").fill(JSON.stringify({mandatorySkills:["Fixture skill"],minimumMonths:0}));
    await page.getByRole("button",{name:"Save review",exact:true}).click();
    await expect(page.getByText("Vacancy review saved.")).toBeVisible();
    const approved = row(await api.from("jobs").select("*").eq("id",id).single());
    expect(approved.verification_status).toBe("admin-reviewed");
    expect(approved.last_verified_at).toBe(pending.last_verified_at);
    expect(approved.original_posted_at).toBe(pending.original_posted_at);
    row(await api.from("jobs").update({
      last_synced_at:new Date().toISOString(),verification_status:"pending",apply_url:sourceUrl,
      canonical_url:sourceUrl,original_posted_at:null,source_content:sourceContent,
    }).eq("id",id));
    const resynced = row(await api.from("jobs").select("*").eq("id",id).single());
    expect(resynced.verification_status).toBe("admin-reviewed");
    expect(resynced.last_verified_at).toBe(pending.last_verified_at);
    expect(resynced.apply_url).toBe(pending.apply_url);
    expect((await recommendation()).job?.matchScore).toBe(80);
    const recheck = await context.request.post(target,{data:{action:"corroborate",jobId:id,link:official.postingUrl}});
    expect(recheck.ok()).toBe(true);
    expect((await recheck.json()).outcome).toBe("rechecked");
    const timings = [];
    for (let i=0; i<20; i++) {
      const sample = await recommendation();
      expect(sample.job?.matchScore).toBe(80);
      timings.push({ms:sample.duration,serverTiming:sample.timing});
    }
    timings.sort((a,b)=>a.ms-b.ms);

    // Simulate the previous review having recorded a different employer description.
    const proof = row(await api.from("job_verification_history").select("id,evidence").eq("job_id",id)
      .not("evidence->>provider","is",null).order("id",{ascending:false}).limit(1).single());
    expect(proof.evidence.officialLink).toBe(official.postingUrl);
    row(await api.from("job_verification_history").update({
      evidence:{...proof.evidence,requirementsVersion:"qa-prior-employer-description"},
    }).eq("id",proof.id));
    row(await api.from("jobs").update({last_verified_at:new Date(Date.now()-25*3600000).toISOString()}).eq("id",id));
    const testBoards = process.env.ASHBY_BOARDS;
    process.env.ASHBY_BOARDS = "openai:OpenAI";
    try {
      expect(await recheckCorroboratedVacancy(api)).toBe(true);
    } finally {
      if (testBoards === undefined) delete process.env.ASHBY_BOARDS;
      else process.env.ASHBY_BOARDS = testBoards;
    }
    const check = row(await api.from("job_verification_checks").select("outcome,next_check_at").eq("job_id",id).single());
    expect(check.outcome).toBe("open");
    expect(Date.parse(check.next_check_at)).toBeGreaterThan(Date.now()+23*3600000);
    const changedRequirements = row(await api.from("jobs").select("verification_status,requirements").eq("id",id).single());
    expect(changedRequirements.verification_status).toBe("cross-verified");
    expect(changedRequirements.requirements.requiresReview).toBe(true);
    expect((await recommendation()).job).toBeUndefined();
    expect((await context.request.patch(target,{data:{...approval,requirements:{mandatorySkills:["Fixture skill"],minimumMonths:0}}})).ok()).toBe(true);
    expect((await recommendation()).job?.matchScore).toBe(80);
    row(await api.from("jobs").update({
      last_synced_at:new Date().toISOString(),verification_status:"pending",apply_url:sourceUrl,
      original_posted_at:null,source_content:sourceContent,location_text:"A different publisher location",
    }).eq("id",id));
    const changed = row(await api.from("jobs").select("verification_status").eq("id",id).single());
    expect(changed.verification_status).toBe("pending");
    expect((await recommendation()).job).toBeUndefined();
    await page.getByLabel("Publisher vacancy URL").fill(sourceUrl);
    await page.getByRole("button",{name:"Find publisher vacancy"}).click();
    await page.getByRole("combobox",{name:"Decision",exact:true}).selectOption({label:"rejected"});
    await page.getByLabel("Verification evidence").fill("Controlled publisher rejection acceptance review.");
    await page.getByRole("button",{name:"Save review",exact:true}).click();
    await expect(page.getByText("Vacancy review saved.")).toBeVisible();
    const rejected = row(await api.from("jobs").select("verification_status").eq("id",id).single());
    expect(rejected.verification_status).toBe("rejected");
    expect((await recommendation()).job).toBeUndefined();
    console.log("Corroboration benchmark",JSON.stringify({
      median:(timings[9].ms+timings[10].ms)/2,p95:timings[18].ms,maximum:timings[19].ms,tail:timings.slice(-3),
    }));
  } finally {
    await api.from("jobs").delete().eq("id",id);
    if (employerFixtureId) await api.from("jobs").delete().eq("id",employerFixtureId);
    if (userId) await api.auth.admin.deleteUser(userId);
    await Promise.all([context.close(),candidate.close()]);
  }
});

test("the fresh Jobicy Grafana listing corroborates against its actual Greenhouse posting",async ({browser,baseURL}) => {
  const env = process.env;
  test.skip(baseURL!=="http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
  "Requires isolated local Supabase and the local Admin credentials.");
  const freshFeed = await fetch("https://jobicy.com/api/v2/remote-jobs?count=50",{signal:AbortSignal.timeout(10000)});
  expect(freshFeed.ok).toBe(true);
  const publisher = (await freshFeed.json()).jobs.find(job=>job.id===173806);
  test.skip(!publisher,"The measured publisher vacancy has left the live feed.");
  const official = "https://job-boards.greenhouse.io/grafanalabs/jobs/6116456004";
  const context = await browser.newContext({baseURL});
  context.setDefaultTimeout(15000);
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const id = randomUUID();
  const {data:alreadyIndexed,error:checkError} = await db.from("jobs").select("id").eq("source_url",publisher.url).limit(1);
  expect(checkError).toBeNull();
  test.skip(alreadyIndexed.length>0,"The live vacancy is already indexed and must remain unmodified.");
  try {
    const inserted = await db.from("jobs").insert({id,source:"jobicy",source_name:"Jobicy",external_id:String(publisher.id),
      dedupe_key:"qa-live-"+id,title:publisher.jobTitle,company:publisher.companyName,city:publisher.jobGeo,
      country:publisher.jobGeo,source_url:publisher.url,apply_url:publisher.url,posted_at:publisher.pubDate,
      expires_at:publisher.expiryDate,source_content:{description:publisher.jobDescription,language:"en"},
      remote:true,verification_status:"pending",requirements:{requiresReview:true}});
    expect(inserted.error).toBeNull();
    const login = await context.request.post("/api/auth/login",{data:{role:"admin",
      email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}});
    expect(login.ok()).toBe(true);
    const page = await context.newPage();
    await page.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded"});
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await page.getByLabel("Publisher vacancy URL").fill(publisher.url);
    await page.getByRole("button",{name:"Find publisher vacancy",exact:true}).click();
    await page.getByLabel("Official application URL").fill(official);
    const checked = page.waitForResponse(response=>response.url().endsWith("/api/admin/job-intelligence") &&
      response.request().postDataJSON()?.action==="corroborate");
    await page.getByRole("button",{name:"Verify employer posting",exact:true}).click();
    const evidence = await (await checked).json();
    expect(evidence.outcome).toBe("corroborated");
    expect(evidence.requisition).toBe("27423");
    expect(Date.parse(evidence.publication)).toBeGreaterThan(Date.now()-30*86400000);
    expect(evidence.application).toBe(official);
    const {data:job,error} = await db.from("jobs").select("source_url,apply_url,original_posted_at,requirements").eq("id",id).single();
    expect(error).toBeNull();
    expect(job.source_url).toBe(publisher.url);
    expect(job.apply_url).toBe(publisher.url);
    expect(evidence.candidateApplication).toBe(publisher.url);
    expect(Date.parse(job.original_posted_at)).toBe(Date.parse(evidence.publication));
    expect(job.requirements.requiresReview).toBe(true);
  } finally {
    await db.from("jobs").delete().eq("id",id);
    await context.close();
  }
});

test("official Teaching Vacancies JobPosting proves an open employer application path",async ({browser,baseURL}) => {
  const env = process.env;
  test.skip(baseURL!=="http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD ||
    env.STEP_A_LIVE_STRUCTURED!=="1","Requires local QA and an authorized Teaching Vacancies rule in the dev server.");
  const link = "https://teaching-vacancies.service.gov.uk/jobs/teaching-and-learning-assistant-6d176b44-12f1-490b-bb63-c4598df0d709";
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const context = await browser.newContext({baseURL});
  const id = randomUUID();
  const source = "https://www.arbeitnow.com/jobs/local-review-" + id;
  try {
    const added = await db.from("jobs").insert({id,source:"arbeitnow",source_name:"QA publisher fixture",external_id:id,
      dedupe_key:"qa-structured-"+id,title:"Teaching and Learning Assistant",company:"Haverstock School",
      source_url:source,apply_url:source,country:"United Kingdom",verification_status:"pending"});
    expect(added.error).toBeNull();
    expect((await context.request.post("/api/auth/login",{data:{role:"admin",
      email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}})).ok()).toBe(true);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded"});
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await page.getByLabel("Publisher vacancy URL").fill(source);
    await page.getByRole("button",{name:"Find publisher vacancy",exact:true}).click();
    await page.getByLabel("Official application URL").fill(link);
    const checked = page.waitForResponse(response=>response.url().endsWith("/api/admin/job-intelligence") &&
      response.request().postDataJSON()?.action==="corroborate");
    await page.getByRole("button",{name:"Verify employer posting",exact:true}).click();
    const evidence = await (await checked).json();
    expect(evidence.outcome).toBe("corroborated");
    expect(evidence.application).toBe(link);
    expect(evidence.publication).toBe("2026-12-18T00:00:00.000Z");
    expect(evidence.deadline).toBe("2027-01-22T09:00:00.000Z");
    const {data:job,error} = await db.from("jobs").select("requirements,verification_status").eq("id",id).single();
    expect(error).toBeNull();
    expect(job.verification_status).toBe("cross-verified");
    expect(job.requirements.requiresReview).toBe(true);
  } finally {
    await db.from("jobs").delete().eq("id",id);
    await context.close();
  }
});

test("the real translation worker supplies current translated evidence to Job Intelligence",async ({browser,baseURL}) => {
  const env = process.env;
  test.skip(baseURL!=="http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD ||
    env.STEP_A_LIVE_TRANSLATION!=="1","Requires local QA and the configured free translation provider or local model.");
  test.setTimeout(120000);
  const id = randomUUID();
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const context = await browser.newContext({baseURL});
  const publisher = "https://www.arbeitnow.com/jobs/local-translation-"+id;
  const original = "Compétences requises : React, SQL. Un minimum de 3 ans d’expérience professionnelle est requis. Postulez à https://example.org/jobs/246.";
  try {
    const {error} = await db.from("jobs").insert({id,source:"arbeitnow",source_name:"QA translation fixture",external_id:id,
      dedupe_key:"qa-translation-"+id,title:"Développeur Frontend",company:"Example Employer",
      source_url:publisher,apply_url:publisher,verification_status:"cross-verified",
      source_content:{language:"fr",description:original},requirements:{requiresReview:true}});
    expect(error).toBeNull();
    expect((await context.request.post("/api/auth/login",{data:{role:"admin",
      email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}})).ok()).toBe(true);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    await page.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded"});
    const endpoint="/api/admin/job-intelligence";
    const response = await context.request.post(endpoint,{data:{action:"translate",jobId:id},timeout:60000});
    expect(response.ok()).toBe(true);
    expect((await response.json()).outcome).toBe("translated");
    const {data:text,error:lookupError} = await db.rpc("job_requirement_translation",{p_id:id});
    expect(lookupError).toBeNull();
    expect(text).toContain("https://example.org/jobs/246");
    expect(text).toMatch(/\b3\b/);
    expect(text).not.toBe(original);
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await page.getByLabel("Publisher vacancy URL").fill(publisher);
    await page.getByRole("button",{name:"Find publisher vacancy",exact:true}).click();
    const captured = page.waitForResponse(res=>res.url().endsWith(endpoint) &&
      res.request().postDataJSON()?.action==="interpret-requirements");
    await page.getByRole("button",{name:"Extract requirements",exact:true}).click();
    const {interpretation} = await (await captured).json();
    expect(interpretation.findings.some(item=>item.field==="minimumMonths" && item.value==="36")).toBe(true);
    await expect(page.getByRole("region",{name:"Requirement findings"})).toContainText("36");
    const {data:stored} = await db.from("jobs").select("source_content,requirements").eq("id",id).single();
    expect(stored.source_content.description).toBe(original);
    expect(stored.requirements.requiresReview).toBe(true);
  } finally {
    await db.from("jobs").delete().eq("id",id);
    await context.close();
  }
});
