import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";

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
import {writeFileSync,readdirSync} from "node:fs";
import {AI_PROVIDERS} from "../src/lib/server/ai/providerCatalog.mjs";
const save=(name,data)=>writeFileSync("qa/royal/"+name+".json",JSON.stringify(data,null,2)+"\n");
try{
 const admin=await account("admin"), member=await account("member");
 const guest=await browser.newPage({baseURL});
 const security={};
 for(const [name,r] of [["member",member.r],["guest",guest.request],["admin",admin.r]]){
   security[name]=(await r.get("/api/admin/content")).status();
 }
 save("authorization",security);
 if(process.argv.includes("--providers")){
  const results=[];
  for(const {id} of AI_PROVIDERS){
   const row={id};
   for(const mode of ["connection","inference"]){
    if(mode==="inference"&&!["ollama","openrouter","rules"].includes(id))continue;
    try{
      const r=await admin.r.post("/api/ai/test",{data:{provider:id,mode,model:id==="openrouter"?"openrouter/free":""},timeout:60000});
      const v=await r.json();
      row[mode]={status:r.status(),code:v.code||v.status,models:v.availableModels,compatible:v.compatibleModels,ms:v.durationMs,model:v.model,usable:!!v.replyPreview?.trim()};
    }catch{row[mode]={status:"unavailable"};}
   }
   results.push(row); save("providers",results);
  }
 }
 const routes=readdirSync("src/app",{recursive:true}).filter(x=>/(^|\/)page.js$/.test(x)).map(x=>"/"+x.replace(/\(.*?\)\//g,"").replace(/\/?page.js$/,"")).sort();
 const rows=[];
 for(const path of routes){
   const row={path,views:[]};rows.push(row);
   if(path.includes("[")||path==="/document-print")continue;
   const p=path.startsWith("/candidate/")?member.page:path.startsWith("/admin")&&path!=="/admin/login"?admin.page:guest;
   try{
    await p.setViewportSize({width:1440,height:930});
    const r=await p.goto(path,{waitUntil:"domcontentloaded",timeout:60000});
    row.status=r.status();
    await p.waitForTimeout(900);
    const consent=p.getByRole("button",{name:/necessary only/i}).first();
    if(await consent.isVisible())await consent.click();
    row.redirect=new URL(p.url()).pathname!==path;
    for(const width of [1440,390,768]){
     await p.setViewportSize({width,height:900});
     await p.evaluate(d=>document.documentElement.dataset.theme=d,width===390?"dark":"light");
     await p.waitForTimeout(330);
     row.views.push(await p.evaluate(()=>{
       const nav=performance.getEntriesByType("navigation")[0];
       return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,theme:document.documentElement.dataset.theme,
        error:/Application error|Something went wrong|This page could not be found/i.test(document.body.innerText),
        ttfb:Math.round(nav.responseStart),fcp:Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime||0)};
     }));
     if(["/","/candidate/dashboard","/candidate/jobs","/admin/dashboard","/login","/templates"].includes(path)&&width!==768)
       await p.screenshot({path:"qa/royal/"+(path.slice(1).replaceAll("/","-")||"home")+"-"+width+".png",timeout:10000});
    }
   }catch{row.failed=true;}
   save("routes",rows);console.log(path,row.status,row.views.length);
 }
 save("exceptions",errors);
}finally{await browser.close();}
