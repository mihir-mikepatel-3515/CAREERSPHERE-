import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.use({ trace: "off", video: "off", screenshot: "off" });

async function register(api) {
  expect((await (await api.get("/api/auth/register")).json()).demo).toBe(true);
  const email = `fixture-${randomUUID()}@example.com`;
  const password = "Za3!" + randomUUID();
  const data = {
    firstName: "Test", lastName: "Candidate", country: "IN",
    mobile: "98" + String(Date.now()).slice(-8), email, password, confirmPassword: password,
  };
  for (const action of ["start", "email", "mobile", "create"]) {
    const response = await api.post("/api/auth/register", { data: { ...data, action, code: "12345" } });
    expect(response.status(), action).toBe(200);
  }
  const login = await api.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  return { id: (await login.json()).user.id, email, mobile: data.mobile };
}

test("personal approval, partial retry and persisted builder handoff", async ({page, baseURL}) => {
  test.skip(process.env.E2E_LOCAL_DOCUMENTS !== "1" || baseURL !== "http://localhost:3001" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321");
  test.setTimeout(360000);
  page.setDefaultTimeout(30000);
  const api = page.request;
  const {id,email,mobile} = await register(api);
  const key = "careersphere-profile-"+id;
  const put = async (key,value) => expect((await api.put("/api/user-data",{data:{key,value}})).status()).toBe(200);
  const read = async () => (await (await api.get("/api/user-data")).json()).rows.find(row=>row.data_key===key).data;
  await put("careersphere-onboarding-"+id,{onboarding_skipped:true,tour_skipped:true});
  await put(key,{personalInfo:{fullName:"Test Candidate",email,mobile,city:"Surat"},
    professionalHeadline:"Engineer",professionalSummary:"Building accessible sites",
    technicalSkills:["React","SQL","CSS"].map(skillName=>({skillName}))});
  await page.route("**/api/profile/extract",route=>route.continue({
    postData:JSON.stringify({...route.request().postDataJSON(),provider:"rules"})
  }));
  const d=page.getByRole("dialog");
  const button=name=>d.getByRole("button",{name,exact:true});
  const field=name=>d.getByRole("textbox",{name});
  const row=name=>d.locator("article").filter({has:page.getByRole("textbox",{name})});
  const extract=async text=>{
    await page.goto("/candidate/dashboard?template=classic-professional&accent=%23123456");
    await page.getByRole("button",{name:/necessary only/i}).click({timeout:3500}).catch(()=>{});
    await page.getByLabel("Career information").fill(text,{timeout:25000});
    await page.getByRole("button",{name:"Extract & Review"}).click();
    await expect(field(/State/)).toBeVisible({timeout:90000});
  };
  await extract("State / Province: Gujarat\nCity: Ahmedabad\nCountry: India\nPostal Code: 380001\nWebsite: https://example.org");
  await row(/State/).getByText("Approve",{exact:true}).click();
  await expect(d.getByText(/1 saved · 4 remaining/).first()).toBeVisible({timeout:25000});
  expect((await read()).personalInfo.state).toBe("Gujarat");
  await field(/City/).fill("");
  await field(/City/).pressSequentially("New City");
  await expect(field(/City/)).toBeFocused();
  await field(/Postal/i).fill("");
  await row(/Country/).getByRole("checkbox").uncheck();
  await expect(button("Approve All (2)")).toBeVisible({timeout:25000});
  let fail=true;
  await page.route("**/api/profile/review",route=>{
    const req=route.request();
    if(fail && req.method()==="POST" && req.postDataJSON().approve){
      fail=false;
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
  await row(/City/).getByText("Approve",{exact:true}).click();
  await expect(button("Retry")).toBeVisible({timeout:25000});
  await button("Cancel").click();
  await expect(d.getByText(/45% complete/)).toBeVisible({timeout:25000});
  await expect(d.locator("article")).toHaveCount(5);
  await expect(button(/Continue to Resume/)).toHaveCount(0);
  await button("Retry").click();
  await expect(d.getByText(/2 saved · 3 remaining/)).toBeVisible({timeout:25000});
  await button("Restore").click();
  await button("Finish Remaining Items").click();
  await field(/Postal/i).fill("380001");
  await button("Approve All (3)").click();
  await expect(d.getByText(/50% complete/)).toBeVisible({timeout:25000});
  expect((await read()).personalInfo).toMatchObject({city:"New City",state:"Gujarat",postalCode:"380001"});
  await button(/Continue to Resume/).click();
  await button(/Cancel countdown/).click();
  await page.waitForTimeout(3200);
  await expect(page).toHaveURL(/dashboard/);
  await button(/Continue to Resume/).click();
  await expect(page).toHaveURL(/candidate\/resume.*123456/,{timeout:45000});
  await expect(page.getByLabel("State / Province",{exact:true})).toHaveValue("Gujarat",{timeout:45000});
  await expect.poll(async()=>{
    const docs=(await (await api.get("/api/user-data")).json()).rows.find(r=>r.data_key==="careersphere-resumes-"+id);
    const draft=docs?.data.resumes[0];
    return [draft?.selectedTemplate,draft?.customization?.accentColor];
  },{timeout:30000}).toEqual(["single-column","#123456"]);
  await page.goto("/candidate/profile?mode=manual");
  await page.reload();
  await expect(page.getByLabel("State / Province",{exact:true})).toHaveValue("Gujarat",{timeout:30000});
  const profile=await read();
  profile.personalInfo.state="";
  profile.education=[{degree:"BSc",institution:"Test Lab"}];
  await put(key,profile);
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem("cs_theme","dark"));
  await extract("State / Province: Gujarat\nAddress: Test Road");
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await button("Cancel").click();
  await expect(d.getByText(/65% complete/)).toBeVisible({timeout:20000});
  await button("Go Back to Review").click();
  await button("Approve All (2)").click();
  await expect(d.getByText("2 saved · 0 remaining",{exact:true})).toBeVisible({timeout:30000});
  expect((await read()).personalInfo.state).toBe("Gujarat");
  expect(await d.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true);
  await button(/Continue to Resume/).click();
  await button("Continue now").click();
  await expect(page).toHaveURL(/candidate\/resume/,{timeout:30000});
});
