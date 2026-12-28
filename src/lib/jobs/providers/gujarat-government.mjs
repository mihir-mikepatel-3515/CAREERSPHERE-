import {normalizeJob,stripMarkup} from "../normalize.js";
import {portals} from "../gujarat.mjs";

function officialLink(cell,base) {
  const href=cell.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
  if(!href || href.startsWith("#"))return "";
  try {
    const url=new URL(href.replaceAll("&amp;","&"),base);
    if(url.protocol==="https:" && url.hostname.endsWith(".gujarat.gov.in") && !url.username && !url.password && !url.port)return url.href;
  } catch {}
  return "";
}

export function parseNotices(source,html,now=Date.now()) {
  const base=portals[source];
  if(!base || /<title>[^<]*(captcha|access denied)|firewall captcha/i.test(html))throw Error("Verification required");
  for(const [,table] of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
    const headers=Array.from(table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi),m=>stripMarkup(m[1]));
    const index=pattern=>headers.findIndex(h=>pattern.test(h));
    const ad=index(/adv(t|ertisement).*no/i), title=index(/description|post name|name of post/i);
    const closing=index(/last.*date|end date|closing date/i);
    if([ad,title,closing].includes(-1))continue;
    const jobs=[];
    for(const [,row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
      const cells=Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),m=>m[1]);
      if(!cells.length)continue;
      const values=cells.map(stripMarkup);
      const date=values[closing]?.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
      if(!date || !/\d/.test(values[ad]||"") || !values[title])throw Error("Unrecognized notice");
      const [,d,m,y,h="23",min="59"]=date;
      const local=new Date(Date.UTC(+y,+m-1,+d,+h,+min,59));
      if(local.getUTCDate()!==+d||+m>12||+m<1||+h>23||+min>59)throw Error("Invalid deadline");
      const expiresAt=local.getTime()-330*60000;
      if(expiresAt<=now)continue;
      const notification=officialLink(cells[ad],base)||officialLink(cells[title],base)||base;
      const apply=officialLink(cells[index(/apply online/i)]||"",base)||base;
      const job=normalizeJob({title:values[title],company:source,source:"government",sourceName:source,
        sourceUrl:notification,externalId:source.toLowerCase()+":"+values[ad],description:values[title],
        category:"Government",location:"Gujarat, India",country:"India",expiresAt});
      if(!job)throw Error("Invalid recruitment notice");
      jobs.push({...job,recruitment:{indexedOnly:true,advertisement:values[ad],vacancies:values[index(/total posts|vacancies/i)],notification,apply}});
    }
    return jobs;
  }
  throw Error("No readable recruitment table");
}

export async function notices(source){
  const response=await fetch(portals[source],{redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("HTTP "+response.status);
  return parseNotices(source,await response.text());
}
