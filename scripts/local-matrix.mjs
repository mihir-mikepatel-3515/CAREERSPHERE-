import { chromium, firefox, webkit, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

export async function matrix({account,baseURL}) {
  const member = await account("member");
  const admin = await account("admin");
  const states = {
    member: await member.page.context().storageState(),
    admin: await admin.page.context().storageState(),
  };
  const rows = [];
  mkdirSync(".env.audit",{recursive:true,mode:0o700});
  for (const engine of [chromium,firefox,webkit]) {
    const name = engine.name();
    const browser = await engine.launch(engine === chromium ? {channel:"chrome"} : {});
    try {
      console.log(name,browser.version());
      for (const [role, routes] of Object.entries({
        guest: ["/", "/jobs", "/templates", "/login", "/register", "/contact"],
        member: ["/candidate/dashboard","/candidate/jobs","/candidate/applications","/candidate/profile"],
        admin: ["/admin/dashboard","/admin/content","/admin/jobs/sync","/admin/users"],
      })) {
        const page = await browser.newPage({baseURL, storageState:states[role]});
        const errors = [];
        page.on("pageerror", e => errors.push(e.name));
        page.on("response", r => {if (r.status()>=500) errors.push(r.status());});
        for (const width of [1440,768,390]) {
          await page.setViewportSize({width,height:850});
          for (const route of routes) {
            const response = await page.goto(route,{waitUntil:"domcontentloaded",timeout:60000});
            await page.waitForSelector("h1, main, form",{timeout:15000});
            await expect(page.getByText("Checking your CareerSphere session...")).toHaveCount(0);
            if (route==="/admin/content") await expect(page.getByLabel("Heading",{exact:true})).toBeVisible();
            await page.waitForTimeout(450);
            const metrics = await page.evaluate(()=>{
              const nav=performance.getEntriesByType("navigation")[0];
              return {
                ttfb:Math.round(nav.responseStart),dom:Math.round(nav.domContentLoadedEventEnd),
                overflow:document.documentElement.scrollWidth-innerWidth,
                path:location.pathname,
              };
            });
            const row={name,route,width,status:response.status(),...metrics,errors:errors.splice(0)};
            rows.push(row);
            writeFileSync(".env.audit/matrix.json",JSON.stringify(rows));
            console.log(name,width,route,row.status,row.dom,row.overflow,row.errors.length);
          }
        }
        await page.context().close();
      }
    } finally {await browser.close();}
  }
  expect(rows.filter(r=>r.status!==200 || r.path!==r.route || r.errors.length || r.overflow>0)).toEqual([]);
}
