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
  let otherUserId;
  let settingsSnapshot;
  const createdRevisions = [];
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
    requireData(await db.from("job_preview_profiles").insert({profile_id:profileId,label:"Authorized React QA"}));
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
      {company:"Step A Needs CA",city:"Surat",requirements:{...req,certifications:["CA"]},canonical:"needs-ca"},
      {company:"Step A Unrelated",city:"Surat",title:"Medical Officer",requirements:req,canonical:"unrelated"},
      {company:"Step A US-only",city:"Surat",remote:true,requirements:{...req,workplace:"remote",remoteCountries:["US"]},canonical:"us-only"},
      {company:"Step A Closed",city:"Surat", requirements:req, canonical:"closed",closed_at:new Date().toISOString()},
    ].map(({canonical,...row},index) => ({
      title:"React Developer", remote:false, ...row, country:"India", state:"Gujarat", location_text:`${row.city}, Gujarat, India`,
      source:"ashby", source_name:"Ashby",external_id:`qa:${id}:${index}`,job_type:"full-time",skills:["React","TypeScript"],
      posted_at:listingDate,original_posted_at:listingDate,last_verified_at:listingDate,verification_status:index===1?"admin-reviewed":"employer",
      workplace_lat:row.city === "Surat" ? 21.1702 : 23.0225,workplace_lon:row.city === "Surat" ? 72.8311 : 72.5714,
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
    async function measure(url) {
      const started = performance.now();
      const res = await context.request.get(url);
      expect(res.status()).toBe(200);
      const matching = await res.json();
      return {matching, ms:Math.round(performance.now()-started), timing:res.headers()["server-timing"]};
    }
    const first = await measure(matchingUrl);
    expect(first.matching.total).toBe(1);
    expect(first.matching.jobs[0].company).toBe("Step A High");
    expect(first.matching.jobs[0].matchScore).toBe(100);
    expect(first.timing).toMatch(/matching;dur=\d+/);
    expect((await measure(matchingUrl)).timing).toContain("cacheHit;dur=0");
    const warm = [];
    for (let i = 0; i < 10; i++) {
      const sample = await measure(matchingUrl);
      expect(sample.matching.total).toBe(1);
      warm.push({ms:sample.ms, phases:Object.fromEntries(sample.timing.split(", ").map(span => {
        const [name,value] = span.split(";dur=");
        return [name,Number(value)];
      }))});
    }
    const times = warm.map(sample => sample.ms).sort((a,b) => a-b);
    console.log("JOB_BOARD_BENCHMARK",JSON.stringify({first:{ms:first.ms,timing:first.timing},
      median:(times[4]+times[5])/2,p95:times[9],max:times[9],warm}));
    const combined = await measure(matchingUrl+"&city=Surat&district=Surat&state=Gujarat&country=India&days=7&workMode=hybrid&jobType=full-time&salaryMin=450000&salaryMax=700000&currency=INR&skills=React");
    expect(combined.matching.jobs.map(job => job.company)).toEqual(["Step A High"]);
    const natural = await measure(matchingUrl+"&q="+encodeURIComponent("React Developer in Surat, 2–4 years experience, ₹4–7 LPA, hybrid, full-time, posted within seven days"));
    expect(natural.matching.total).toBe(1);
    expect((await measure(matchingUrl+"&currency=USD")).matching.total).toBe(0);
    expect((await measure(matchingUrl+"&workMode=on-site")).matching.total).toBe(0);
    expect((await measure(matchingUrl+"&deadlineDays=7")).matching.total).toBe(0);
    expect((await measure(matchingUrl+"&skills=Python")).matching.total).toBe(0);
    const nearby = await measure("/api/job-board?mode=verified&region=near-me&radiusKm=10&userLat=21.1702&userLon=72.8311&employer=Step%20A");
    expect(nearby.matching.jobs.map(job => job.company)).toEqual(["Step A High"]);

    const postalJob = rows[0];
    requireData(await db.from("jobs").update({requirements:{...req,postalCode:"395003"},workplace_lat:null,workplace_lon:null})
      .eq("id",fixtureIds[0]));
    const postalSearch = "/api/job-board?mode=verified&postalCode=395003&postalRadius=10&employer=Step%20A%20High";
    const fromPostal = await measure(postalSearch);
    expect(fromPostal.matching.total).toBe(1);
    expect(fromPostal.matching.jobs[0].distanceKm).toBe(0);
    expect((await measure(postalSearch)).timing).toContain("cacheHit;dur=0");
    expect((await measure("/api/job-board?mode=verified&postalCode=110001&postalRadius=25&employer=Step%20A%20High")).matching.total).toBe(0);
    const unknownPostal = await context.request.get("/api/job-board?mode=verified&postalCode=999999&postalRadius=25");
    expect(unknownPostal.status()).toBe(400);
    requireData(await db.from("jobs").update({requirements:postalJob.requirements,workplace_lat:postalJob.workplace_lat,workplace_lon:postalJob.workplace_lon})
      .eq("id",fixtureIds[0]));
    const invalidated = await measure(postalSearch);
    expect(invalidated.timing).not.toContain("cacheHit;dur=0");
    expect(invalidated.matching.jobs[0].distanceKm).toBeGreaterThan(0);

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
    expect((await context.request.put("/api/user-data",{data:{key:"careersphere-profile-"+userId,value:{...profile,
      personalInfo:{fullName:"Matching QA"},technicalSkills:[{skillName:"React"},{skillName:"TypeScript"}]}}})).ok()).toBe(true);
    const candidate = await context.newPage();
    await candidate.goto("/candidate/jobs?region=gujarat&location=Surat",{waitUntil:"domcontentloaded",timeout:90000});
    await candidate.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2500}).catch(()=>{});
    await expect(candidate.getByText("Step A High",{exact:true})).toBeVisible({timeout:45000});
    const highCard = candidate.locator('[aria-haspopup="dialog"][role="button"]').filter({hasText:"Step A High"});
    await expect(highCard.getByText("Deadline not disclosed",{exact:true})).toBeVisible();
    await expect(highCard.getByRole("link",{name:"Apply Now",exact:true})).toHaveAttribute("href",rows[0].apply_url);
    await expect(highCard.getByRole("link",{name:"Make CV for This Job",exact:true})).toHaveAttribute("href",
      `/candidate/resume/new?kind=cv&jobId=${fixtureIds[0]}`);
    await highCard.getByRole("button",{name:"View details",exact:true}).click();
    const details = candidate.getByRole("dialog",{name:"Selected job details"});
    await expect(details).toBeVisible();
    await expect(details.getByRole("link",{name:"View Original Listing"})).toHaveAttribute("href",rows[0].source_url);
    await details.getByRole("button",{name:"Close details"}).click();
    const saving = candidate.waitForResponse(res => res.url().endsWith("/api/jobs/saved") && res.request().method() === "POST");
    await highCard.getByRole("button",{name:"Save job",exact:true}).click();
    expect((await saving).status()).toBe(201);
    await expect(highCard.getByRole("button",{name:"Remove saved job",exact:true})).toBeVisible();
    const removing = candidate.waitForResponse(res => res.url().includes("/api/jobs/saved?jobId=") && res.request().method() === "DELETE");
    await highCard.getByRole("button",{name:"Remove saved job",exact:true}).click();
    expect((await removing).ok()).toBe(true);
    await highCard.getByRole("button",{name:"Track Application",exact:true}).click();
    const application = candidate.getByRole("dialog",{name:"Apply for React Developer",exact:true});
    await expect(application).toBeVisible();
    await application.getByRole("button",{name:"Close",exact:true}).click();
    await candidate.getByRole("button",{name:"Compatibility for React Developer",exact:true}).first().click();
    const compatibility = candidate.getByRole("dialog",{name:"Job compatibility report"});
    await expect(compatibility.getByRole("heading",{name:"Category scores"})).toBeVisible();
    await expect(compatibility.getByText("BTech · Documented as BTech",{exact:true})).toBeVisible();
    await expect(compatibility.getByText("Skills · 100% · 30.00 of 30 points",{exact:true})).toBeVisible();
    await candidate.getByRole("button",{name:"Close compatibility report"}).click();
    const compatibilityPath = "/api/jobs/compatibility";
    expect((await context.request.post(compatibilityPath,{data:{jobId:fixtureIds[4]}})).status()).toBe(404);
    requireData(await db.from("jobs").update({requirements:{...req,mandatorySkills:["React"],preferredSkills:["Vue","Go"]},
      skills:["React"]}).eq("id",fixtureIds[0]));
    expect((await admin.request.post(compatibilityPath,{data:{jobId:fixtureIds[0]}})).status()).toBe(401);
    const otherUser = {email:`matching-other-${id}@example.com`,password:`Aa1!${id}`};
    otherUserId = requireData(await db.auth.admin.createUser({...otherUser,email_confirm:true})).user.id;
    const otherCookies = new Map();
    const otherAuth = createServerClient(config.NEXT_PUBLIC_SUPABASE_URL,config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...otherCookies.values()],setAll:added=>added.forEach(cookie=>otherCookies.set(cookie.name,cookie))},
    });
    requireData(await otherAuth.auth.signInWithPassword(otherUser));
    const otherContext = await browser.newContext({baseURL});
    try {
      await otherContext.addCookies([...otherCookies.values()].map(({name,value})=>({name,value,url:baseURL})));
      const denied = await otherContext.request.post(compatibilityPath,{data:{jobId:fixtureIds[0]}});
      expect(denied.status()).toBe(404);
      expect(await denied.json()).not.toHaveProperty("report");
    } finally { await otherContext.close(); }
    const atThreshold = await context.request.post(compatibilityPath,{data:{jobId:fixtureIds[0]}});
    expect(atThreshold.ok()).toBe(true);
    const {report:threshold} = await atThreshold.json();
    expect(threshold.match.score).toBe(80);
    expect(threshold.evidence.transfers).toContainEqual({required:"Vue",documented:"React"});
    await candidate.reload({waitUntil:"domcontentloaded"});
    await candidate.getByRole("button",{name:"Compatibility for React Developer",exact:true}).first().click();
    await expect(compatibility.getByRole("link",{name:"Technical skills"})).toHaveAttribute("href","/candidate/profile?section=technicalSkills");
    await compatibility.getByRole("button",{name:"Explore transferable skills",exact:true}).click();
    await expect(compatibility.getByRole("region",{name:"Transferability suggestions"})).toBeVisible({timeout:20000});
    await compatibility.getByRole("link",{name:"Technical skills"}).click();
    await expect(candidate).toHaveURL(/\/candidate\/profile\?section=technicalSkills/,{timeout:45000});
    await expect(candidate.locator('[aria-current="step"]')).toContainText("Skills",{timeout:30000});
    await candidate.getByLabel("Technical skills, separated by commas").fill("React, TypeScript, Vue");
    await expect(candidate.getByText("Profile saved",{exact:true})).toBeVisible({timeout:20000});
    await expect.poll(async ()=>{
      const response = await context.request.post(compatibilityPath,{data:{jobId:fixtureIds[0]}});
      return (await response.json()).report?.match.score;
    },{timeout:12000}).toBe(90);
    requireData(await db.from("jobs").update({requirements:req,skills:["React","TypeScript"]}).eq("id",fixtureIds[0]));
    await candidate.goto("/candidate/jobs?region=gujarat&location=Surat",{waitUntil:"domcontentloaded",timeout:90000});
    await candidate.getByRole("button",{name:"Job Preferences",exact:true}).click();
    const dialog = candidate.getByRole("dialog",{name:"Job preferences",exact:true});
    await expect(dialog.getByLabel("Preferred locations")).toHaveValue("Surat",{timeout:30000});
    await dialog.getByLabel("Preferred locations").fill("Ahmedabad");
    await dialog.getByRole("button",{name:"Save preferences"}).click();
    await expect(dialog).toBeHidden();
    const saved = requireData(await db.from("job_preferences").select("preferences").eq("profile_id",profileId).single());
    expect(saved.preferences.locations).toEqual(["Ahmedabad"]);
    const pagedRows = Array.from({length:22},(_,index) => ({
      ...rows[0],company:`Pagination QA ${index}`,external_id:`qa:${id}:page-${index}`,dedupe_key:`qa-${id}-page-${index}`,
      source_url:`https://jobs.ashbyhq.com/qa/${id}-page-${index}`,apply_url:`https://jobs.ashbyhq.com/qa/${id}-page-${index}`,
      canonical_url:`https://jobs.ashbyhq.com/qa/${id}-page-${index}`,
      requirements:index === 0 ? {...req,mandatorySkills:["React"],preferredSkills:["Go"]} : req,
      skills:index === 0 ? ["React"] : ["React","TypeScript"],
      expires_at:new Date(Date.now()+(index === 20 ? -86400000 : 86400000*3)).toISOString(),
    }));
    fixtureIds.push(...requireData(await db.from("jobs").insert(pagedRows).select("id")).map(row => row.id));
    await candidate.getByRole("button",{name:"Job Preferences",exact:true}).click();
    await dialog.getByLabel("Preferred locations").fill("Surat");
    await dialog.getByRole("button",{name:"Save preferences"}).click();
    await expect(dialog).toBeHidden();
    const pagingUrl="/api/job-board?mode=verified&employer=Pagination%20QA&deadlineDays=4";
    const firstPage=(await measure(pagingUrl)).matching;
    expect(firstPage.total).toBe(21);
    expect(firstPage.jobs).toHaveLength(20);
    expect(firstPage.jobs.every(job => job.matchScore === 100)).toBe(true);
    const secondPage=(await measure(pagingUrl+"&cursor="+encodeURIComponent(firstPage.nextCursor))).matching;
    expect(secondPage.total).toBe(21);
    expect(secondPage.jobs.map(job => job.matchScore)).toEqual([85]);
    expect(new Set([...firstPage.jobs,...secondPage.jobs].map(job => job.id)).size).toBe(21);
    const boundary = requireData(await db.from("jobs").insert({
      ...rows[0],company:"Boundary QA",external_id:`qa:${id}:boundary`,dedupe_key:`qa-${id}-boundary`,
      source_url:`https://jobs.ashbyhq.com/qa/${id}-boundary`,canonical_url:`https://jobs.ashbyhq.com/qa/${id}-boundary`,
      requirements:{...req,minimumMonths:undefined,maximumMonths:undefined,postalCode:"395006"},
    }).select("id").single());
    fixtureIds.push(boundary.id);
    const boundarySearch="/api/job-board?mode=verified&employer=Boundary%20QA&postalCode=395006";
    expect((await measure(boundarySearch)).matching.jobs.map(job => job.matchScore)).toEqual([80]);
    expect((await measure(boundarySearch+"&minimumScore=80.01")).matching.total).toBe(0);
    expect((await measure(boundarySearch.replace("395006","395007"))).matching.total).toBe(0);
    await candidate.getByRole("button",{name:"Advanced Filters",exact:true}).click();
    await expect(candidate.getByLabel("Maximum annual salary")).toBeVisible();
    await expect(candidate.getByLabel("Postal code")).toBeVisible();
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
    expect(old.preferences.locations).toEqual(["Surat"]);

    const login = await admin.request.post("/api/auth/login",{data:{
      email:config.CAREERSPHERE_LOCAL_ADMIN_EMAIL,password:config.CAREERSPHERE_LOCAL_ADMIN_PASSWORD,role:"admin",
    }});
    expect(login.status()).toBe(200);
    const adminPage = await admin.newPage();
    await adminPage.goto("/admin/jobs/intelligence",{waitUntil:"domcontentloaded",timeout:90000});
    await adminPage.getByRole("button",{name:"Necessary only",exact:true}).click({timeout:2500}).catch(()=>{});
    const minimum = adminPage.getByLabel("Minimum compatibility");
    await expect(minimum).toBeVisible({timeout:45000});
    await adminPage.getByRole("button",{name:/^\d+ conflicting$/}).click();
    await expect(adminPage.getByLabel("Review status")).toHaveValue("conflicting");
    await adminPage.getByRole("button",{name:/^\d+ suspicious$/}).click();
    await expect(adminPage.getByLabel("Review status")).toHaveValue("suspicious");
    await adminPage.getByRole("button",{name:/^\d+ expired$/}).click();
    await expect(adminPage.getByLabel("Review status")).toHaveValue("expired");
    await adminPage.getByRole("button",{name:"Next review page"}).click();
    await expect(adminPage.getByRole("navigation",{name:"Vacancy review pages"})).toContainText("Page 2");
    await adminPage.getByText("Indexed vacancies by provider").click();
    await expect(adminPage.getByText(/^jobtech · \d+$/)).toBeVisible();
    if (config.STEP_B_FOCUSED!=="1") {
      await adminPage.getByRole("button",{name:"Index semantic search batch"}).click();
      await expect(adminPage.getByRole("status").filter({hasText:/indexed \d+ vacancies|no eligible work/i})).toBeVisible({timeout:30000});
    }
    await adminPage.getByLabel("Authorized QA profile").selectOption(profileId);
    await adminPage.getByLabel("Review status").selectOption("employer");
    await adminPage.getByLabel("Preview vacancy").selectOption(fixtureIds[2],{timeout:30000});
    await adminPage.getByRole("button",{name:"Preview matching results"}).click();
    const preview = adminPage.getByRole("region",{name:"Matching preview result"});
    await expect(preview.getByText("Experience · Failed",{exact:true})).toBeVisible({timeout:30000});
    const audit = requireData(await db.from("operations_log").select("id").eq("action","Job compatibility preview")
      .eq("target",fixtureIds[2]+":"+profileId).limit(1));
    expect(audit).toHaveLength(1);
    console.log("STEP_B_QA_AUDIT_ID",audit[0].id);
    expect((await context.request.post(compatibilityPath,{data:{jobId:fixtureIds[0],profileId:nextProfile.id}})).status()).toBe(400);
    await expect(preview.getByText(/Excluded ·/)).toBeVisible();
    await adminPage.getByRole("button",{name:"Recalculate eligible matches"}).click();
    await expect(adminPage.getByText(/completed · \d+ eligible vacancies/)).toBeVisible({timeout:30000});
    expect((await admin.request.post("/api/admin/job-intelligence",{data:{action:"recalculate",profileId:nextProfile.id}})).status()).toBe(404);
    settingsSnapshot = requireData(await db.from("job_matching_settings").select("*").maybeSingle());
    const automaticVerification = adminPage.getByLabel("Automatic cross-source verification");
    const nextScore = "90";
    await automaticVerification.uncheck();
    await minimum.fill(nextScore);
    await adminPage.getByRole("button",{name:"Save changes",exact:true}).click();
    await expect(adminPage.getByText(/Matching settings saved/)).toBeVisible();
    createdRevisions.push(requireData(await db.from("job_matching_settings").select("revision").single()).revision);
    await adminPage.reload();
    await expect(minimum).toHaveValue(nextScore,{timeout:30000});
    await expect(automaticVerification).not.toBeChecked();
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
    const currentConfig = (await (await admin.request.get("/api/admin/job-intelligence")).json());
    const badWeights = {...currentConfig.settings,weights:{...currentConfig.settings.weights,skills:0}};
    expect((await admin.request.put("/api/admin/job-intelligence",{data:{settings:badWeights,revision:currentConfig.revision}})).status()).toBe(400);
    const changed = await admin.request.put("/api/admin/job-intelligence",{data:{settings:{...currentConfig.settings,minimumScore:95,crossVerification:true},revision:currentConfig.revision}});
    expect(changed.status()).toBe(200);
    createdRevisions.push((await changed.json()).revision);
    await adminPage.reload();
    await expect(minimum).toHaveValue("95",{timeout:30000});
    await expect(automaticVerification).toBeChecked();
    await adminPage.getByText("Configuration history").click();
    await adminPage.getByRole("button",{name:`Restore revision ${createdRevisions[0]}`,exact:true}).click();
    await expect(minimum).toHaveValue("90",{timeout:30000});
    await expect(automaticVerification).not.toBeChecked();
    createdRevisions.push(requireData(await db.from("job_matching_settings").select("revision").single()).revision);
    const roles = [
      ["Senior Full Stack Developer","Node.js",120],
      ["Graphic Designer","Illustrator",24],
      ["Business Analyst","Excel",24],
      ["Graduate QA Analyst","SQL",0],
      ["Retail Store Supervisor","Inventory management",24],
    ];
    const reference = new Date(Date.now()-86400000).toISOString();
    const roleJobs = roles.map(([title,skill,months],index) => ({
      ...rows[0],title,company:`Profile Matrix QA ${index}`,external_id:`qa:${id}:role-${index}`,
      dedupe_key:`qa-${id}-role-${index}`,source_url:`https://jobs.ashbyhq.com/qa/${id}-role-${index}`,
      canonical_url:`https://jobs.ashbyhq.com/qa/${id}-role-${index}`,posted_at:reference,last_verified_at:reference,
      skills:[skill],requirements:{...req,minimumMonths:months,maximumMonths:undefined,mandatorySkills:[skill]},
    }));
    fixtureIds.push(...requireData(await db.from("jobs").insert(roleJobs).select("id")).map(job => job.id));
    for(const [title,skill,months] of roles) {
      const roleProfile = requireData(await db.from("career_profiles").insert({
        user_id:userId,profile_name:title,status:"available",profile_data:{
          professionalHeadline:title,technicalSkills:[skill],education:[{degree:"BTech"}],
          workExperience:months ? [{jobTitle:title,startDate:months===120?"2013-01":"2023-01",endDate:"2025-12"}] : [],
        },
      }).select("id").single());
      requireData(await db.from("job_preferences").insert({user_id:userId,profile_id:roleProfile.id,preferences:{
        locations:["Surat"],country:"India",workplace:"hybrid",salary:400000,currency:"INR",employment:["full-time"],
      }}));
      expect((await context.request.patch(`/api/profiles/${roleProfile.id}`,{data:{action:"activate"}})).ok()).toBe(true);
      const result=(await measure("/api/job-board?mode=verified&employer=Profile%20Matrix%20QA")).matching;
      expect(result.profileId).toBe(roleProfile.id);
      expect(result.jobs.map(job => job.title)).toEqual([title]);
      console.log("QA_PROFILE",title,result.total);
    }
  } finally {
    if (createdRevisions.length) {
      await db.from("job_matching_history").delete().in("revision",createdRevisions);
      if (settingsSnapshot) await db.from("job_matching_settings").upsert(settingsSnapshot);
      else await db.from("job_matching_settings").delete().eq("singleton",true);
    }
    if (fixtureIds.length) await db.from("jobs").delete().in("id",fixtureIds);
    if (otherUserId) await db.auth.admin.deleteUser(otherUserId);
    if (userId) await db.auth.admin.deleteUser(userId);
    await Promise.all([context.close(),admin.close()]);
  }
});
