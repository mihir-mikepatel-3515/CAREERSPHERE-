import {createRequire} from "node:module";
import {mkdirSync,writeFileSync} from "node:fs";
const require=createRequire(import.meta.url);
export async function audit({account,browser,baseURL,errors,expect}) {
 mkdirSync(".env.audit",{recursive:true,mode:0o700});
 const rows=[];
 const member=await account("member"), admin=await account("admin");
 const guest=await browser.newPage({baseURL});
 guest.on("pageerror", e => errors.push(e.name));
 expect((await guest.request.get("/api/jobs/activity")).status()).toBe(401);
 expect((await member.r.get("/api/jobs/activity")).status()).toBe(200);
 expect((await member.r.get("/api/admin/content")).status()).toBe(403);
 const urls="/ /jobs /candidate/dashboard /candidate/jobs /admin/dashboard /admin/jobs /admin/operations /contact /templates /login /admin/content /admin/users /admin/settings /admin/jobs/sync /candidate/applications /candidate/saved-jobs /candidate/profile /candidate/cv /register /resources /about /privacy /terms /resume-examples /cover-letter-examples".split(" ");
 for(const route of urls){
   const p=route.startsWith("/admin/")?admin.page:route.startsWith("/candidate/")?member.page:guest;
   for(const width of [1440,390]){
    await p.setViewportSize({width,height:850});
    const response=await p.goto(route,{waitUntil:"domcontentloaded",timeout:75000});
    await p.waitForTimeout(800);
    if (route.startsWith("/candidate/")) await expect(p.getByText("Checking your CareerSphere session...")).toHaveCount(0);
    const consent=p.getByRole('button',{name:/necessary only/i});
    if(await consent.isVisible())await consent.click();
    await p.evaluate(d=>document.documentElement.dataset.theme=d,width===390?"dark":"light");
    await p.waitForTimeout(400);
    const perf=await p.evaluate(()=>{
      const n=performance.getEntriesByType("navigation")[0];
      return {ttfb:Math.round(n.responseStart),dom:Math.round(n.domContentLoadedEventEnd),
        fcp:Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime||0),
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    expect(new URL(p.url()).pathname).toBe(route);
    await p.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    const issues=await p.evaluate(async()=>{
      const results=await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});
      return results.violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,20).map(n=>[n.target.join(" "),n.failureSummary?.slice(0,240)])]);
    });
    if (route === "/templates") {
      const last = p.locator(".resume-template-preview-button").last();
      await last.scrollIntoViewIfNeeded();
      await expect(last.locator(".resume-sheet").first()).toBeVisible();
    }
    rows.push({route,width,status:response.status(),...perf,issues});
    writeFileSync(".env.audit/final.json",JSON.stringify(rows));
    console.log(route,width,response.status(),perf.dom,issues.map(i=>i[0]+":"+i[1]).join(","));
   }
 }
 console.log("page exceptions",errors.length);
 expect(errors).toEqual([]);
 expect(rows.filter(row=>row.status!==200 || row.overflow>0 || row.issues.length)).toEqual([]);
}
