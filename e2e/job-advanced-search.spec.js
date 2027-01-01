import {randomUUID} from "node:crypto";
import {expect,test} from "@playwright/test";
import {createClient} from "@supabase/supabase-js";
import {createServerClient} from "@supabase/ssr";

test.use({channel:"chrome",headless:false,launchOptions:{slowMo:300}});

test("verified candidate search, ordering, persistence and Admin configuration",async ({browser,baseURL})=>{
  const env = process.env;
  test.skip(baseURL!=="http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
    "Requires the isolated local Supabase and Chrome setup.");
  test.setTimeout(240000);
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const admin = await browser.newContext({baseURL});
  const contexts = [admin];
  const users = [];
  const ids = [];
  const changedRevisions = [];
  let previousSettings;
  const read = result=>{if (result.error) throw Error(result.error.message);return result.data;};
  const now = Date.now();
  const id = randomUUID();
  const company = "Step C Search "+id.slice(0,8);
  async function member(suffix) {
    const credentials = {email:`step-c-${suffix}-${id}@example.com`,password:`Qa!a9${id}`};
    const user = read(await db.auth.admin.createUser({...credentials,email_confirm:true})).user;
    users.push(user.id);
    const jar = new Map();
    const auth = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...jar.values()],setAll:entries=>entries.forEach(item=>jar.set(item.name,item))},
    });
    read(await auth.auth.signInWithPassword(credentials));
    const context = await browser.newContext({baseURL,viewport:{width:1440,height:900}});
    contexts.push(context);
    await context.addCookies([...jar.values()].map(({name,value})=>({name,value,url:baseURL})));
    return {context,user};
  }
  try {
    const {context,user} = await member("owner");
    const profile = read(await db.from("career_profiles").insert({user_id:user.id,profile_name:"Step C QA",
      profile_data:{professionalHeadline:"React Frontend Developer",technicalSkills:["React","TypeScript","PostgreSQL"],
        personalInfo:{city:"Surat",country:"India"},education:[{degree:"BTech"}],
        workExperience:[{jobTitle:"React Frontend Developer",startDate:"2018-01",endDate:"2023-06"}]},status:"available"
    }).select("id").single());
    read(await db.from("user_preferences").upsert({user_id:user.id,active_profile_id:profile.id}));
    read(await db.from("job_preferences").insert({user_id:user.id,profile_id:profile.id,preferences:{
      country:"India",workplace:"hybrid",salary:400000,employment:["full-time"],authorization:["India"],
    }}));
    const requirements = {minimumMonths:12,mandatorySkills:["React"],qualifications:["BTech"],
      workplace:"hybrid",employmentType:"full-time",salaryPeriod:"annual",industry:"Fintech",workAuthorization:["India"]};
    const variations = [
      {key:"near",city:"Surat",days:2,salary:700000,req:{...requirements,postalCode:"395003",visaSponsorship:"offered"}},
      {key:"far",city:"Ahmedabad",days:1,salary:900000,req:{...requirements,postalCode:"380001",visaSponsorship:"not-offered"}},
      {key:"unknown",city:null,days:3,salary:null,req:requirements},
      {key:"boundary",city:"Surat",days:5,salary:650000,req:{...requirements,preferredSkills:["Vue","Java"]}},
      {key:"below",city:"Surat",days:2,salary:700000,req:{...requirements,preferredSkills:["Vue","Java","Python"]}},
      {key:"pending",city:"Surat",days:2,salary:700000,req:requirements,verification_status:"pending"},
      {key:"stale",city:"Surat",days:45,salary:700000,req:requirements},
      {key:"expired",city:"Surat",days:2,salary:700000,req:requirements,expires_at:new Date(now-1000).toISOString()},
      {key:"mirror",city:"Surat",days:2,salary:700000,req:{...requirements,certifications:["CA"]}},
    ];
    const rows = variations.map(({key,city,days,salary,req,...extra})=>{
      const jobId = randomUUID();
      ids.push(jobId);
      const source = key==="mirror" ? "greenhouse" : "ashby";
      return {id:jobId,title:"React Frontend Developer",company,source,external_id:"sc:"+id+":"+key,source_name:"QA verified fixture",
        city,state:city ? "Gujarat" : null,country:"India",category:"Software",job_type:"full-time",remote:false,
        posted_at:new Date(now-days*86400000).toISOString(),original_posted_at:new Date(now-days*86400000).toISOString(),
        last_verified_at:new Date(now-60000).toISOString(),verification_status:"employer",
        requirements:req,skills:["React"],salary_min:salary,salary_max:salary,currency:salary ? "INR" : null,
        source_url:`https://jobs.ashbyhq.com/qa/${id}-${key}`,apply_url:`https://jobs.ashbyhq.com/qa/${id}-${key}`,
        canonical_url:`https://example.org/job/${id}-${key==="mirror" ? "near" : key}`,dedupe_key:"qa-step-c-"+jobId,
        source_content:{language:"en",description:"Build frontend components. Operate Kafka and investigate observability dashboards."},
        ...extra,
      };
    });
    read(await db.from("jobs").insert(rows));
    const labels = jobs=>jobs.map(job=>variations[ids.indexOf(job.id)]?.key);
    const request = async (filters={})=>{
      const r = await context.request.post("/api/job-board",{data:{mode:"verified",employer:company,...filters}});
      expect(r.status()).toBe(200);
      return {body:await r.json(),timing:r.headers()["server-timing"]};
    };
    const coldStarted = performance.now();
    const baseline = await request();
    const cold = Math.round(performance.now()-coldStarted);
    expect(labels(baseline.body.jobs).sort()).toEqual(["boundary","far","near","unknown"]);
    expect(baseline.body.jobs.find(job=>job.id===ids[3]).matchScore).toBe(80);
    const metrics = [];
    for(let i=0;i<10;i+=1) {
      const started=performance.now();
      const result=await request();
      metrics.push({ms:Math.round(performance.now()-started),timing:result.timing});
      expect(result.timing).toContain("cacheHit");
    }
    metrics.sort((a,b)=>a.ms-b.ms);
    console.log("STEP_C_SEARCH_TIMING",JSON.stringify({cold,median:(metrics[4].ms+metrics[5].ms)/2,
      p95:metrics[9].ms,maximum:metrics[9].ms,slowestTiming:metrics[9].timing}));
    expect(labels((await request({q:"fronend",sort:"relevance"})).body.jobs)).toContain("near");
    expect(labels((await request({q:"frontend engineer in Surat",sort:"relevance"})).body.jobs).sort()).toEqual(["boundary","near"]);
    expect((await request({q:"Kafka observability"})).body.total).toBe(4);
    expect((await request({q:"zzqabcdefghx"})).body.total).toBe(0);
    for (const [sort,first] of Object.entries({"best-match":"far",newest:"far","salary-desc":"far",nearest:"boundary"})) {
      const result = labels((await request({sort})).body.jobs);
      expect(result[0]).toBe(first);
    }
    const combined = {visaSponsorship:"offered",workAuthorization:"IN",industry:"Fintech",category:"Software",state:"Gujarat",
      country:"India",city:"Surat",postalCode:"395003",preferredRadius:10,education:"BTech",skills:"React.js",
      workMode:"hybrid",jobType:"full-time",days:7,salaryMin:600000,salaryMax:800000,currency:"INR",minimumScore:90};
    expect(labels((await request(combined)).body.jobs)).toEqual(["near"]);
    expect((await request({industry:"Software",category:"Software"})).body.total).toBe(0);
    expect((await request({visaSponsorship:"not-offered",preferredRadius:10})).body.total).toBe(0);
    expect((await context.request.post("/api/job-board",{data:{mode:"verified",minimumScore:79.99}})).status()).toBe(400);
    expect((await context.request.post("/api/job-board",{data:{mode:"verified",typoFilter:"true"}})).status()).toBe(400);
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto("/candidate/jobs?"+new URLSearchParams({employer:company,...combined}),{waitUntil:"domcontentloaded"});
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    const card=page.locator('[aria-haspopup="dialog"][role="button"]').filter({hasText:company});
    await expect(card).toHaveCount(1,{timeout:45000});
    await expect(card.getByText("Visa sponsorship available")).toBeVisible();
    await expect(card.getByRole("link",{name:"Apply Now",exact:true})).toHaveAttribute("href",rows[0].apply_url);
    await expect(card.getByRole("link",{name:"Make CV for This Job",exact:true})).toHaveAttribute("href",`/candidate/resume/new?kind=cv&jobId=${ids[0]}`);
    await expect(card.getByRole("button",{name:"Save job",exact:true})).toBeVisible();
    const remembered=page.waitForResponse(r=>r.url().endsWith("/api/jobs/search-history") && r.request().method()==="POST");
    await page.getByRole("button",{name:"Find Jobs",exact:true}).click();
    expect((await remembered).status()).toBe(201);
    await page.getByText("Saved & recent searches",{exact:true}).click();
    await expect(page.getByRole("link",{name:/Surat · hybrid/})).toBeVisible();
    await page.getByLabel("Search name",{exact:true}).fill("Surat Step C");
    await page.getByRole("button",{name:"Save search",exact:true}).click();
    await expect(page.getByText("Search saved.",{exact:true})).toBeVisible();
    await page.getByRole("link",{name:"View saved searches"}).click();
    await expect(page.getByRole("heading",{name:"Surat Step C",exact:true})).toBeVisible({timeout:45000});
    await page.getByRole("link",{name:"Open matching jobs"}).click();
    await expect(card).toHaveCount(1,{timeout:45000});
    await page.setViewportSize({width:390,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const other = await member("other");
    expect((await (await other.context.request.get("/api/jobs/search-history")).json()).recent).toEqual([]);
    expect((await (await other.context.request.get("/api/job-alerts")).json()).searches).toEqual([]);
    expect((await other.context.request.get("/api/admin/job-intelligence")).status()).toBe(401);
    expect((await admin.request.post("/api/auth/login",{data:{role:"admin",email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,
      password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}})).ok()).toBe(true);
    previousSettings=read(await db.from("job_matching_settings").select("*").maybeSingle());
    const adminPage = await admin.newPage();
    await adminPage.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded",timeout:90000});
    await adminPage.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2500}).catch(()=>{});
    const typo = adminPage.getByLabel("Typo tolerance",{exact:true});
    await expect(typo).toBeVisible({timeout:45000});
    await typo.uncheck();
    await adminPage.getByLabel("Available job categories, separated by commas").fill("Software");
    await adminPage.getByLabel("Verified sponsorship and work authorization filters").uncheck();
    const saved = adminPage.waitForResponse(response=>response.url().endsWith("/api/admin/job-intelligence")
      && response.request().method()==="PUT");
    await adminPage.getByRole("button",{name:"Save changes",exact:true}).click();
    const change = await saved;
    expect(change.ok()).toBe(true);
    changedRevisions.push((await change.json()).revision);
    await adminPage.reload();
    await expect(typo).not.toBeChecked({timeout:45000});
    await expect(adminPage.getByLabel("Available job categories, separated by commas")).toHaveValue("Software");
    expect((await context.request.post("/api/job-board",{data:{mode:"verified",visaSponsorship:"offered"}})).status()).toBe(400);
    expect((await request({q:"fronend"})).body.total).toBe(0);
    expect((await request()).body.total).toBe(4);
    read(await db.from("jobs").update({status:"expired"}).eq("id",ids[0]));
    expect(labels((await request()).body.jobs)).not.toContain("near");
  } finally {
    if (changedRevisions.length) {
      if (previousSettings) await db.from("job_matching_settings").upsert(previousSettings);
      else await db.from("job_matching_settings").delete().eq("singleton",true);
      await db.from("job_matching_history").delete().in("revision",changedRevisions);
    }
    if (ids.length) await db.from("jobs").delete().in("id",ids);
    for (const userId of users) await db.auth.admin.deleteUser(userId);
    await Promise.all(contexts.map(context=>context.close()));
  }
});
