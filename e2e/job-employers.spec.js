import { randomUUID } from "node:crypto";
import { expect,test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

test.use({channel:"chrome",headless:false,launchOptions:{slowMo:300}});

test("employer profile, evidence, reporting and Admin block preserve verified matching",async ({browser,baseURL})=>{
  const env=process.env;
  test.skip(baseURL!=="http://localhost:3001" || env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
  "Requires isolated local Supabase and Chrome.");
  test.setTimeout(180000);
  const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const member=await browser.newContext({baseURL,viewport:{width:1440,height:900}});
  const admin=await browser.newContext({baseURL});
  const read=({data,error})=>{if(error) throw new Error(error.message);return data;};
  const key=randomUUID();
  const company="Employer QA "+key.slice(0,8);
  const website=`https://qa-${key.slice(0,8)}.example.com/`;
  const credentials={email:`employer-step-d-${key}@example.com`,password:`Qa!a9${key}`};
  const stamp=new Date(Date.now()-86400000).toISOString();
  const jobIds=[];
  let userId;
  let employerId;
  try {
    userId=read(await db.auth.admin.createUser({...credentials,email_confirm:true})).user.id;
    const jar=new Map();
    const ssr=createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...jar.values()],setAll:items=>items.forEach(item=>jar.set(item.name,item))},
    });
    read(await ssr.auth.signInWithPassword(credentials));
    await member.addCookies([...jar.values()].map(({name,value})=>({name,value,url:baseURL})));
    const profile=read(await db.from("career_profiles").insert({user_id:userId,profile_name:"Step D QA",status:"available",
      profile_data:{professionalHeadline:"React Frontend Developer",technicalSkills:["React","TypeScript"],
        personalInfo:{city:"Surat",country:"India"},education:[{degree:"BTech"}],
        workExperience:[{jobTitle:"React Frontend Developer",startDate:"2018-01",endDate:"2023-06"}]},
    }).select("id").single());
    read(await db.from("user_preferences").upsert({user_id:userId,active_profile_id:profile.id}));
    read(await db.from("job_preferences").insert({user_id:userId,profile_id:profile.id,
      preferences:{country:"India",workplace:"hybrid",salary:400000,employment:["full-time"]}}));
    expect((await member.request.get("/api/admin/job-employers")).status()).toBe(401);
    expect((await ssr.from("job_employers").select("id")).error?.code).toBe("42501");
    expect((await admin.request.post("/api/auth/login",{data:{role:"admin",email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,
      password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}})).ok()).toBe(true);

    const management=await admin.newPage();
    await management.goto("/admin/jobs/employers",{waitUntil:"domcontentloaded"});
    await management.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await management.getByText("Add employer",{exact:true}).click();
    await management.getByLabel("Company name",{exact:true}).fill(company);
    await management.getByLabel("Official website",{exact:true}).fill(website);
    await management.getByLabel("Evidence URL",{exact:true}).fill(website+"about");
    await management.getByLabel("Registration note").fill("Controlled employer evidence");
    const registered=management.waitForResponse(response=>response.url().endsWith("/api/admin/job-employers") && response.request().method()==="POST");
    await management.getByRole("button",{name:"Register employer"}).click();
    const registration=await registered;
    expect(registration.status()).toBe(201);
    const created=(await registration.json()).employer;
    employerId=created.id;
    const duplicate=await admin.request.post("/api/admin/job-employers",{data:{action:"create",name:company,
      website,source_url:website+"about",board_key:null,note:"duplicate QA check"}});
    expect(duplicate.status()).toBe(409);

    await management.getByText("Company facts",{exact:true}).click();
    await management.getByLabel("Description",{exact:true}).fill("Controlled employer builds QA tools.");
    await management.getByLabel("Technologies (one per line)").fill("React");
    await management.getByLabel("Investigation note",{exact:true}).fill("Verified controlled employer information");
    await management.getByRole("button",{name:"Approve verification"}).click();
    await expect(management.getByRole("heading",{name:company+" · verified"})).toBeVisible({timeout:45000});
    const requirements={mandatorySkills:["React"],minimumMonths:12,qualifications:["BTech"],workplace:"hybrid",employmentType:"full-time",salaryPeriod:"annual"};
    const fixture = (title,extra={})=>{
      const id=randomUUID();
      jobIds.push(id);
      return {id,title,company,city:"Surat",country:"India",state:"Gujarat",employer_id:employerId,job_type:"full-time",
        source:"ashby",source_name:"QA employer ATS",external_id:`qa:${id}`,source_url:website+"jobs/"+id,apply_url:website+"jobs/"+id,
        dedupe_key:"qa-employer-step-d-"+id,original_posted_at:stamp,posted_at:stamp,last_verified_at:stamp,verification_status:"employer",
        requirements,skills:["React","TypeScript"],salary_min:600000,salary_max:700000,currency:"INR",source_content:{description:"Build QA software."},...extra};
    };
    const mirrorCanonical=website+"jobs/unique";
    read(await db.from("jobs").insert([
      fixture("React Frontend Developer",{employer_id:null,canonical_url:mirrorCanonical}),
      fixture("React Frontend Developer mirror",{employer_id:null,canonical_url:mirrorCanonical,source:"lever",verification_status:"admin-reviewed"}),
      fixture("React Developer - mandatory certification",{requirements:{...requirements,certifications:["CA"]}}),
      fixture("React Developer - expired",{expires_at:new Date(Date.now()-1000).toISOString()}),
      fixture("React Developer - pending",{verification_status:"pending"}),
    ]));
    await management.getByLabel("Verified vacancy ID").fill(jobIds[4]);
    await management.getByLabel("Association evidence").fill("Compare exact employer and vacancy evidence");
    await management.getByRole("button",{name:"Link vacancy",exact:true}).click();
    await expect(management.getByRole("alert").filter({hasText:"unverified"})).toBeVisible({timeout:30000});
    await management.getByLabel("Verified vacancy ID").fill(jobIds[0]);
    await management.getByRole("button",{name:"Link vacancy",exact:true}).click();
    await expect(management.getByRole("status").filter({hasText:"Employer review saved."})).toBeVisible({timeout:30000});
    const feed=async ()=> (await (await member.request.post("/api/job-board",{data:{mode:"verified",employer:company}})).json()).jobs;
    expect((await feed()).map(job=>job.id)).toEqual([jobIds[0]]);
    expect((await feed())[0].employerId).toBe(employerId);
    const page=await member.newPage();
    await page.goto("/candidate/jobs?"+new URLSearchParams({employer:company}),{waitUntil:"domcontentloaded"});
    await page.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2000}).catch(()=>{});
    await page.getByRole("link",{name:company,exact:true}).click({timeout:45000});
    await expect(page.getByRole("heading",{name:company,exact:true})).toBeVisible({timeout:45000});
    await expect(page.getByText("Controlled employer builds QA tools.")).toBeVisible();
    await expect(page.getByText("1 eligible opening")).toBeVisible({timeout:45000});
    await expect(page.locator("[aria-hidden='true']").filter({hasText:/^E$/})).toBeVisible();
    await page.getByRole("button",{name:"Analyze employer fit"}).click();
    await expect(page.getByText(/Documented matching skills · React/)).toBeVisible({timeout:45000});
    const report=page.getByRole("heading",{name:"Report a concern"}).locator("..");
    await report.getByLabel("What did you observe?").fill("Controlled payment concern.");
    await report.getByRole("button",{name:"Send report"}).click();
    await expect(report.getByText("Report sent for review.")).toBeVisible({timeout:45000});
    await report.getByLabel("Report target").selectOption("job");
    await report.getByLabel("What did you observe?").fill("Controlled vacancy concern.");
    await report.getByRole("button",{name:"Send report"}).click();
    await expect(report.getByText("Report sent for review.")).toBeVisible({timeout:45000});
    await page.setViewportSize({width:390,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await management.reload({waitUntil:"domcontentloaded"});
    await management.getByLabel("Search employers").fill(company);
    await management.getByRole("button",{name:company,exact:true}).click();
    const investigation=management.getByRole("region",{name:"Employer review"});
    await expect(investigation.getByText(/Controlled payment concern/)).toBeVisible({timeout:30000});
    await investigation.getByLabel("Resolution note").fill("QA reviewed the submitted concern");
    await investigation.getByRole("button",{name:"Resolve",exact:true}).click();
    await expect(investigation.getByText("No open reports.")).toBeVisible({timeout:30000});
    await investigation.getByLabel("Investigation note").fill("Controlled block test");
    await investigation.getByRole("button",{name:"Block employer"}).click();
    await expect(investigation.getByRole("heading",{name:company+" · blocked"})).toBeVisible({timeout:30000});
    expect(await feed()).toEqual([]);
    const stored=read(await db.from("jobs").select("id").in("id",jobIds));
    expect(stored).toHaveLength(jobIds.length);
    await investigation.getByLabel("Investigation note").fill("Controlled unblock test");
    await investigation.getByRole("button",{name:"Unblock employer"}).click();
    await expect(investigation.getByRole("heading",{name:company+" · verified"})).toBeVisible({timeout:30000});
    expect((await feed()).map(job=>job.id)).toEqual([jobIds[0]]);
    expect(read(await db.from("job_reports").select("id").eq("job_id",jobIds[0]))).toHaveLength(1);
  } finally {
    if (jobIds.length) read(await db.from("jobs").delete().in("id",jobIds));
    if (employerId) read(await db.from("job_employers").delete().eq("id",employerId));
    if (userId) read(await db.auth.admin.deleteUser(userId));
    await Promise.all([member.close(),admin.close()]);
  }
});

test("authorized live GitLab evidence and DfE listing import and detail verification",async ({browser,baseURL})=>{
  const env=process.env;
  test.skip(env.STEP_D_LIVE!=="1" || baseURL!=="http://localhost:3001" ||
    env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321","Requires explicit isolated live-provider verification.");
  test.setTimeout(180000);
  const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const admin=await browser.newContext({baseURL});
  const read=({data,error})=>{if(error) throw Error(error.message);return data;};
  const provider="teaching-vacancies";
  const website="https://about.gitlab.com/";
  const priorJobs=read(await db.from("jobs").select("id").eq("source",provider));
  const priorQueue=read(await db.from("sync_queue").select("id").eq("provider",provider));
  const priorLogs=read(await db.from("sync_logs").select("id").eq("provider",provider));
  const exists=read(await db.from("job_employers").select("id").eq("website",website).maybeSingle());
  test.skip(Boolean(exists) || priorJobs.length>0 || priorQueue.length>0 || priorLogs.length>0,
    "Requires unused test targets so existing employer evidence and sync data remain untouched.");
  let employerId;
  try {
    expect((await admin.request.post("/api/auth/login",{data:{role:"admin",email:env.CAREERSPHERE_LOCAL_ADMIN_EMAIL,
      password:env.CAREERSPHERE_LOCAL_ADMIN_PASSWORD}})).ok()).toBe(true);
    const create=await admin.request.post("/api/admin/job-employers",{data:{action:"create",name:"GitLab",
      website,source_url:website,board_key:null,note:"Authorized public company evidence QA"}});
    expect(create.status()).toBe(201);
    const {employer}=await create.json();
    employerId=employer.id;
    const refresh=await admin.request.post("/api/admin/job-employers",{data:{action:"refresh",id:employerId,
      revision:employer.revision,note:"Read official Organization metadata"}});
    expect(refresh.ok()).toBe(true);
    const verified=await refresh.json();
    expect(verified.outcome).toBe("verified");
    expect(verified.employer.status).toBe("verified");
    expect(verified.employer.facts.description).toContain("GitLab");
    console.log("STEP_D_LIVE_EMPLOYER",verified.employer.name,verified.employer.source_url,Object.keys(verified.employer.facts));
    const probe=await admin.request.post("/api/admin/job-sync",{data:{action:"probe",providers:[provider]}});
    expect(probe.ok()).toBe(true);
    const report=await probe.json();
    expect(report.status).toBe("reachable");
    expect(report.valid).toBeGreaterThan(0);
    const sync=await admin.request.post("/api/admin/job-sync",{data:{action:"fetch-now",providers:[provider]},timeout:65000});
    expect(sync.ok()).toBe(true);
    const rows=read(await db.from("jobs").select("id,company,source_url,original_posted_at,expires_at,verification_status")
      .eq("source",provider).order("original_posted_at",{ascending:false}).limit(200));
    expect(rows.length).toBeGreaterThan(0);
    const listing=rows.find(row=>row.verification_status==="government") || rows[0];
    await expect.poll(async ()=>{
      const current=read(await db.from("jobs").select("verification_status").eq("id",listing.id).single());
      if (current.verification_status==="government") return "government";
      const check=await admin.request.post("/api/admin/job-intelligence",{data:{action:"verify",source:provider,jobId:listing.id}});
      if (!check.ok()) return `HTTP ${check.status()}`;
      return read(await db.from("jobs").select("verification_status").eq("id",listing.id).single()).verification_status;
    },{timeout:35000,intervals:[1000,5000,6000]}).toBe("government");
    console.log("STEP_D_LIVE_PROVIDER",JSON.stringify({received:report.valid,imported:rows.length,official:listing.source_url}));
  } finally {
    if (employerId) read(await db.from("job_employers").delete().eq("id",employerId));
    read(await db.from("jobs").delete().eq("source",provider));
    read(await db.from("sync_queue").delete().eq("provider",provider));
    read(await db.from("sync_logs").delete().eq("provider",provider));
    await admin.close();
  }
});
