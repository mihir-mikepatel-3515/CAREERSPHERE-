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
    const description = "Controlled mirror fixture using the original employer identity.";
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
