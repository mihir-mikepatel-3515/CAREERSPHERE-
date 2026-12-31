import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { pipeline } from "@huggingface/transformers";
import { createServerClient } from "@supabase/ssr";

test.use({ channel:"chrome", headless:false, launchOptions:{slowMo:300} });

test("verified job recommendations, profile preferences and Admin settings use local Supabase", async ({browser,baseURL}) => {
  const config = process.env;
  test.skip(baseURL !== "http://localhost:3001" || config.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !config.SUPABASE_SECRET_KEY || !config.CAREERSPHERE_LOCAL_ADMIN_EMAIL || !config.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,
  "Requires isolated local Supabase and the local Admin credentials.");
  test.setTimeout(300000);
  const db = createClient(config.NEXT_PUBLIC_SUPABASE_URL,config.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
  const member = {email:`matching-${randomUUID()}@example.com`,password:`Aa1!${randomUUID()}`};
  const id = randomUUID();
  const fixtureIds = [];
  const context = await browser.newContext({baseURL,viewport:{width:1440,height:900}});
  const admin = await browser.newContext({baseURL});
  let userId;
  let settingsSnapshot;
  let createdRevision;
  const requireData = result => {
    if (result.error) throw Error(result.error.message);
    return result.data;
  };
  try {
    userId = requireData(await db.auth.admin.createUser({...member,email_confirm:true,user_metadata:{full_name:"Matching QA"}})).user.id;
    const profile = {professionalHeadline:"React Developer",technicalSkills:["React","TypeScript"],education:[{degree:"BTech"}],
      workExperience:[{jobTitle:"React Developer",startDate:"2023-01",endDate:"2025-12"}]};
    const profileId = requireData(await db.from("career_profiles").insert({
      user_id:userId, profile_name:"React QA", status:"available", profile_data:profile,
    }).select("id").single()).id;
    requireData(await db.from("user_preferences").upsert({user_id:userId,active_profile_id:profileId}));
    requireData(await db.from("job_preferences").insert({user_id:userId,profile_id:profileId,preferences:{
      locations:["Surat"],country:"India",workplace:"hybrid",salary:400000,currency:"INR",employment:["full-time"],
    }}));
    const listingDate = new Date(Date.now()-86400000).toISOString();
    const req = { mandatorySkills:["React","TypeScript"], workplace:"hybrid", minimumMonths:24, maximumMonths:48,
      qualifications:["BTech"], employmentType:"full-time", salaryPeriod:"annual" };
    const rows = [
      {company:"Step A High", city:"Surat", requirements:req, canonical:"matched"},
      {company:"Step A Mirror",city:"Surat", requirements:req, canonical:"matched"},
      {company:"Step A Ten Years",city:"Surat", requirements:{...req,minimumMonths:120,maximumMonths:undefined}, canonical:"senior"},
      {company:"Step A Ahmedabad",city:"Ahmedabad", requirements:req, canonical:"ahmedabad"},
      {company:"Step A Closed",city:"Surat", requirements:req, canonical:"closed",closed_at:new Date().toISOString()},
    ].map(({canonical,...row},index) => ({
      ...row, title:"React Developer", country:"India", state:"Gujarat", location_text:`${row.city}, Gujarat, India`,
      source:"ashby", source_name:"Ashby",external_id:`qa:${id}:${index}`,job_type:"full-time",skills:["React","TypeScript"],
      posted_at:listingDate,original_posted_at:listingDate,last_verified_at:listingDate,verification_status:index===1?"admin-reviewed":"employer",
      salary_min:500000,salary_max:650000,currency:"INR",source_url:`https://jobs.ashbyhq.com/qa/${id}-${canonical}`,
      apply_url:`https://jobs.ashbyhq.com/qa/${id}-${canonical}`,canonical_url:`https://jobs.ashbyhq.com/qa/${id}-${canonical}`,
      source_content:{language:"en",description:"Frontend software development and building web interfaces."},
      dedupe_key:`qa-${id}-${index}`,
    }));
    fixtureIds.push(...requireData(await db.from("jobs").insert(rows).select("id")).map(row => row.id));

    const cookies = new Map();
    const auth = createServerClient(config.NEXT_PUBLIC_SUPABASE_URL,config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...cookies.values()],setAll:added=>added.forEach(cookie=>cookies.set(cookie.name,cookie))},
    });
    requireData(await auth.auth.signInWithPassword(member));
    await context.addCookies([...cookies.values()].map(({name,value})=>({name,value,url:baseURL})));
    const matchingUrl = "/api/job-board?mode=verified&region=gujarat&location=Surat&employer=Step%20A";
    const res = await context.request.get(matchingUrl);
    expect(res.status()).toBe(200);
    const matching = await res.json();
    expect(matching.total).toBe(1);
    expect(matching.jobs[0].company).toBe("Step A High");
    expect(matching.jobs[0].matchScore).toBe(100);
    expect(res.headers()["server-timing"]).toMatch(/matching;dur=\d+/);
    const warmStart = performance.now();
    const warm = await context.request.get(matchingUrl);
    expect(warm.ok()).toBe(true);
    console.log("Recommendation timings", res.headers()["server-timing"], warm.headers()["server-timing"], "warm HTTP", Math.round(performance.now()-warmStart), "ms");
    const lexicalQuery = "React software engineer";
    const searchUrl = matchingUrl + "&q=" + encodeURIComponent(lexicalQuery);
    expect((await (await context.request.get(searchUrl)).json()).total).toBe(0);
    const extractor = await pipeline("feature-extraction","Xenova/all-MiniLM-L6-v2",{dtype:"q8",local_files_only:true,session_options:{intraOpNumThreads:2}});
    try {
      const {data:inputs,error} = await db.rpc("job_embedding_inputs");
      if (error) throw error;
      const input = inputs.find(row => row.job_id === fixtureIds[0]);
      const vector = await extractor(input.content,{pooling:"mean",normalize:true});
      requireData(await db.from("job_embeddings").upsert({job_id:input.job_id,source_fingerprint:input.fingerprint,
        model:"Xenova/all-MiniLM-L6-v2/q8-v1",embedding:JSON.stringify(vector.tolist()[0])}));
    } finally { await extractor.dispose(); }
    await expect.poll(async () => {
      const response = await context.request.get(searchUrl);
      expect(response.status()).toBe(200);
      return (await response.json()).jobs.map(job => job.company);
    },{timeout:25000}).toEqual(["Step A High"]);
    const response = await context.request.get("/api/admin/job-intelligence");
    expect(response.status()).toBe(401);
    expect((await context.request.post("/api/admin/job-intelligence",{data:{action:"verify"}})).status()).toBe(401);
    const candidate = await context.newPage();
    await candidate.goto("/candidate/jobs?region=gujarat&location=Surat",{waitUntil:"domcontentloaded",timeout:90000});
    await candidate.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2500}).catch(()=>{});
    await expect(candidate.getByText("Step A High",{exact:true})).toBeVisible({timeout:45000});
    await candidate.getByRole("button",{name:"Compatibility for React Developer",exact:true}).first().click();
    await expect(candidate.getByRole("dialog",{name:"Job compatibility report"})).toBeVisible();
    await candidate.getByRole("button",{name:"Close compatibility report"}).click();
    await candidate.getByRole("button",{name:"Job Preferences",exact:true}).click();
    const dialog = candidate.getByRole("dialog",{name:"Job preferences",exact:true});
    await expect(dialog.getByLabel("Preferred locations")).toHaveValue("Surat",{timeout:30000});
    await dialog.getByLabel("Preferred locations").fill("Ahmedabad");
    await dialog.getByRole("button",{name:"Save preferences"}).click();
    await expect(dialog).toBeHidden();
    const saved = requireData(await db.from("job_preferences").select("preferences").eq("profile_id",profileId).single());
    expect(saved.preferences.locations).toEqual(["Ahmedabad"]);
    const nextProfile = requireData(await db.from("career_profiles").insert({
      user_id:userId,profile_name:"Medical QA",status:"available",profile_data:{professionalHeadline:"Medical Officer"},
    }).select("id").single());
    const switched = await context.request.patch(`/api/profiles/${nextProfile.id}`,{data:{action:"activate"}});
    expect(switched.ok()).toBe(true);
    const afterSwitch = await (await context.request.get(matchingUrl)).json();
    expect(afterSwitch.profileId).toBe(nextProfile.id);
    expect(afterSwitch.total).toBe(0);
    const fresh = await (await context.request.get("/api/jobs/preferences")).json();
    expect(fresh.preferences.locations).toEqual([]);
    const old = requireData(await db.from("job_preferences").select("preferences").eq("profile_id",profileId).single());
    expect(old.preferences.locations).toEqual(["Ahmedabad"]);

    const login = await admin.request.post("/api/auth/login",{data:{
      email:config.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:config.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,role:"admin",
    }});
    expect(login.status()).toBe(200);
    const adminPage = await admin.newPage();
    await adminPage.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded",timeout:90000});
    await adminPage.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2500}).catch(()=>{});
    const minimum = adminPage.getByLabel("Minimum compatibility");
    await expect(minimum).toBeVisible({timeout:45000});
    await adminPage.getByText("Indexed vacancies by provider").click();
    await expect(adminPage.getByText(/^jobtech · /)).toBeVisible();
    await adminPage.getByRole("button",{name:"Index semantic search batch"}).click();
    await expect(adminPage.getByRole("status").filter({hasText:/indexed \d+ vacancies|no eligible work/i})).toBeVisible({timeout:30000});
    settingsSnapshot = requireData(await db.from("job_matching_settings").select("*").maybeSingle());
    const nextScore = "90";
    await minimum.fill(nextScore);
    await adminPage.getByRole("button",{name:"Save changes",exact:true}).click();
    await expect(adminPage.getByText(/Matching settings saved/)).toBeVisible();
    createdRevision = requireData(await db.from("job_matching_settings").select("revision").single()).revision;
    await adminPage.reload();
    await expect(minimum).toHaveValue(nextScore,{timeout:30000});
    const activeReturn = await context.request.patch(`/api/profiles/${profileId}`,{data:{action:"activate"}});
    expect(activeReturn.ok()).toBe(true);
    const changedProfile = (await context.request.get("/api/jobs/preferences"));
    expect(changedProfile.ok()).toBe(true);
    const activePrefs = await changedProfile.json();
    expect(activePrefs.profileId).toBe(profileId);
    const reSave = await context.request.put("/api/jobs/preferences",{data:{profileId,preferences:{...activePrefs.preferences,locations:["Surat"]}}});
    expect(reSave.ok()).toBe(true);
    requireData(await db.from("jobs").update({requirements:{...req,mandatorySkills:["React"],preferredSkills:["Go"]},
      skills:["React"]}).eq("id",fixtureIds[0]));
    requireData(await db.from("jobs").update({verification_status:"pending"}).eq("id",fixtureIds[1]));
    const below = await (await context.request.get(matchingUrl)).json();
    expect(below.total).toBe(0);
  } finally {
    if (createdRevision) {
      await db.from("job_matching_history").delete().eq("revision",createdRevision);
      if (settingsSnapshot) await db.from("job_matching_settings").upsert(settingsSnapshot);
      else await db.from("job_matching_settings").delete().eq("singleton",true);
    }
    if (fixtureIds.length) await db.from("jobs").delete().in("id",fixtureIds);
    if (userId) await db.auth.admin.deleteUser(userId);
    await Promise.all([context.close(),admin.close()]);
  }
});
