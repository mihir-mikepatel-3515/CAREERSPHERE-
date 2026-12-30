import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

// Opt in because this test registers two disposable local accounts and requires Chrome.
const localOrigins = ["http://localhost:3001"];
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

test("dashboard order, live review validation and persistent edits",async({page,baseURL})=>{
 test.skip(process.env.E2E_LOCAL_DOCUMENTS!=="1"||!localOrigins.includes(baseURL)||process.env.PW_HEADED_CHROME!=="1");
 test.setTimeout(180000);
 const api=page.request;
 const {id}=await register(api);
 await page.goto("/candidate/dashboard");
 await page.getByRole("button",{name:/necessary only/i}).click({timeout:4000}).catch(()=>{});
 await page.getByText("Skip Setup",{exact:true}).click();
 await page.getByText("Skip Tour",{exact:true}).click();
 const main=page.locator("main");
 const titles=await main.getByRole("heading").allTextContents();
 const order=["Welcome","Update your information","Your Career Journey","My Documents","Application History"].map(t=>titles.findIndex(title=>title.startsWith(t)));
 expect(order.every((n,i)=>n>=0&&(!i||n>order[i-1]))).toBe(true);
 await expect(main.getByText("Check Missing Info",{exact:true})).toHaveCount(0);
 await expect(main.getByRole("navigation",{name:"Member resources"}).getByRole("link")).toHaveCount(6);
 await page.screenshot({path:test.info().outputPath("dashboard-ready.png")});
 const input=page.getByLabel("Career information");
 await page.route("**/api/profile/extract",route=>route.continue({
   postData:JSON.stringify({...route.request().postDataJSON(),provider:"rules"})
 }));
 await input.fill("Professional headline: Software Engineer\nSkills: Python, JavaScript, SQL\nI work as a Software Engineer at Example Labs since 2022.\nI earned a BSc from Example University in 2021.");
 await page.getByRole("button",{name:"Extract & Review"}).click();
 const dialog=page.getByRole("dialog",{name:/Review & Approve/});
 await expect(dialog).toBeVisible({timeout:70000});
 for(const [label,text] of [["Company Name","Sens Edge Technologies Pvt Ltd"],["Institution Name","Veer Narmad South Gujarat University"]]){
   const field=dialog.getByRole("textbox",{name:new RegExp(label)}).first();
   await field.fill("");
   await expect(dialog.getByText("Needs information",{exact:true}).first()).toBeVisible();
   await field.pressSequentially(text,{delay:12});
   await expect(field).toBeFocused();
   await field.press("End");await field.press(".");await field.press("Backspace");
   await field.press("ArrowLeft");await field.press("Shift+ArrowRight");
   await expect(field).toHaveValue(text);
   await field.press("Tab");
   await expect(field).not.toBeFocused();
 }
 await page.screenshot({path:test.info().outputPath("review.png")});
 const submit=dialog.getByRole("button",{name:/^Approve All \(/});
 await submit.evaluate(b=>{b.click();b.click()});
 await expect(dialog.getByText(/saved · 0 remaining/).first()).toBeVisible({timeout:15000});
 await expect(dialog.locator("article")).toHaveCount(0,{timeout:10000});
 await page.reload();
 await expect(page.getByText("Check Missing Info",{exact:true}).first()).toBeVisible({timeout:15000});
 const data=await (await api.get("/api/user-data")).json();
 const profile=data.rows.find(row=>row.data_key==="careersphere-profile-"+id)?.data;
 expect(profile.workExperience.filter(x=>x.company==="Sens Edge Technologies Pvt Ltd")).toHaveLength(1);
 expect(profile.education.filter(x=>x.institution==="Veer Narmad South Gujarat University")).toHaveLength(1);
});
