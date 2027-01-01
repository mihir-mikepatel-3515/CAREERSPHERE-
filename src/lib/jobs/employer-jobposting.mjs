import { Resolver } from "node:dns/promises";
import { request } from "node:https";
import { isIPv4 } from "node:net";
import { normalized } from "./intelligence.mjs";
import { canonicalRecruitmentUrl, recruitmentUrl } from "./verification.mjs";

const limit = 1024 * 1024;

export function employerPostingPolicies(raw = process.env.JOB_POSTING_EMPLOYERS) {
  try {
    const entries = JSON.parse(raw || "[]");
    if (!Array.isArray(entries)) return [];
    return entries.slice(0,100).flatMap(entry => {
      const origin = typeof entry?.origin === "string" ? URL.parse(entry.origin) : null;
      const companySite = typeof entry?.companyOrigin === "string" ? URL.parse(entry.companyOrigin) : origin;
      const path = entry?.pathPrefix;
      const company = typeof entry?.company === "string" ? entry.company.trim() : "";
      if (!origin || !companySite || !recruitmentUrl(origin.origin+"/postings") ||
          !recruitmentUrl(companySite.origin+"/company") || origin.href !== origin.origin+"/" ||
          companySite.href !== companySite.origin+"/" || !company || company.length>150 ||
          typeof path !== "string" || !/^\/(?:[\w-]+\/)+$/.test(path)) return [];
      return [{origin:origin.origin,companyOrigin:companySite.origin,pathPrefix:path,company}];
    });
  } catch { return []; }
}

export function postingPolicy(value, company, policies = employerPostingPolicies()) {
  const url = recruitmentUrl(value);
  if (!url) return null;
  return policies.find(policy => policy.origin===url.origin && normalized(policy.company)===normalized(company) &&
    url.pathname.startsWith(policy.pathPrefix) && url.pathname.length>policy.pathPrefix.length) || null;
}

export function isPublicEmployerAddress(value) {
  if (!isIPv4(value)) return false;
  const [a,b,c] = value.split(".").map(Number);
  return !(a===0 || a===10 || a===127 || a>=224 || (a===100 && b>=64 && b<=127) ||
    (a===169 && b===254) || (a===172 && b>=16 && b<=31) ||
    (a===192 && (b===168 || (b===0 && [0,2].includes(c)) || (b===88 && c===99))) ||
    (a===198 && ([18,19].includes(b) || (b===51 && c===100))) || (a===203 && b===0 && c===113));
}

export async function readEmployerMarkup(link,policy) {
  if (!postingPolicy(link,policy?.company,policy ? [policy] : [])) return {status:0};
  return readOfficialEmployerPage(new URL(link));
}

export async function readOfficialEmployerPage(url) {
  const addresses = await new Resolver({timeout:1400,tries:1}).resolve4(url.hostname);
  if (!addresses.length || addresses.some(address => !isPublicEmployerAddress(address))) return {status:0};
  return new Promise((resolve,reject) => {
    const req = request(url,{
      agent:false,family:4,autoSelectFamily:false,signal:AbortSignal.timeout(5000),
      headers:{Accept:"text/html","Accept-Encoding":"identity"},
      lookup(_hostname,_options,done) { done(null,addresses[0],4); },
    },response => {
      const status = response.statusCode || 0;
      if (status!==200 || !/^text\/html\b/i.test(response.headers["content-type"] || "") ||
          !["identity",undefined].includes(response.headers["content-encoding"])) {
        response.destroy();
        resolve({status});
        return;
      }
      const chunks = [];
      let bytes = 0;
      response.on("error",reject);
      response.on("data",chunk => {
        bytes += chunk.length;
        if (bytes>limit) { response.destroy(); resolve({status:0}); }
        else chunks.push(chunk);
      });
      response.on("end",()=>resolve({status,html:Buffer.concat(chunks).toString("utf8")}));
    });
    req.on("error",reject);
    req.end();
  });
}

function postingNodes(value) {
  if (Array.isArray(value)) return value.flatMap(postingNodes);
  if (!value || typeof value !== "object") return [];
  const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
  const job = types.some(type => ["JobPosting","https://schema.org/JobPosting","http://schema.org/JobPosting"].includes(type));
  return [...(job ? [value] : []),...(Array.isArray(value["@graph"]) ? value["@graph"].flatMap(postingNodes) : [])];
}

function issuedDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return null;
  const calendarDay = new Date(value.slice(0,10));
  if (Number.isNaN(calendarDay.getTime()) || calendarDay.toISOString().slice(0,10)!==value.slice(0,10)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function hasOfficialApplicationForm(html,origin) {
  // Teaching Vacancies starts an upload application on the official service, even when its JSON-LD
  // directApply flag is false. Verify the job-specific form without submitting it.
  if (origin!=="https://teaching-vacancies.service.gov.uk") return false;
  const actions = new Set();
  for (const [,attributes,body] of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const action = attributes.match(/\baction=["'](\/jobseekers\/[\da-f-]{36}\/job_application\/start)["']/i)?.[1];
    if (action && /\bmethod=["']post["']/i.test(attributes) &&
        /<button\b[^>]*>\s*Apply for this job\s*<\/button>/i.test(body)) actions.add(action);
  }
  return actions.size===1;
}

export function evaluateEmployerMarkup(link,policy,{status,html},now = new Date()) {
  if (status===404 || status===410) return {outcome:"official-closed"};
  if (status>=300 && status<400) return {outcome:"conflicting"};
  if (status!==200 || !html) return {outcome:"unavailable"};
  if (/<(?:title|h1)\b[^>]*>[^<]*(?:no longer (?:available|accepting)|position (?:is |has been )?(?:closed|filled)|posting expired)/i.test(html)) {
    return {outcome:"official-closed"};
  }
  const canonical = canonicalRecruitmentUrl(link);
  const postings = [];
  for (const [,attrs,json] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs)) continue;
    try { postings.push(...postingNodes(JSON.parse(json))); } catch { /* Other page markup provides no evidence. */ }
  }
  const matching = postings.filter(posting => canonicalRecruitmentUrl(posting.url || posting.mainEntityOfPage?.["@id"]) === canonical);
  if (matching.length!==1) return {outcome:postings.length ? "conflicting" : "unavailable"};
  const posting = matching[0];
  const employer = posting.hiringOrganization;
  const employerSites = [employer?.sameAs].flat().filter(Boolean).map(value => typeof value === "string" ? URL.parse(value) : null);
  const employerDomain = new URL(policy.companyOrigin).host;
  if (normalized(employer?.name)!==normalized(policy.company) ||
      (employerSites.length && !employerSites.some(site=>site?.host===employerDomain && ["http:","https:"].includes(site.protocol)))) {
    return {outcome:"conflicting"};
  }
  if (/^(closed|expired|archived|withdrawn)$/i.test(posting.jobStatus || posting.employmentStatus || posting.status || "")) {
    return {outcome:"official-closed"};
  }
  const publication = issuedDate(posting.datePosted);
  const deadline = issuedDate(posting.validThrough);
  if (deadline && Date.parse(deadline)<=now.getTime()) return {outcome:"official-closed"};
  if (!publication || Date.parse(publication)>now.getTime()) return {outcome:"undated"};
  // Without a current expiry and a direct application on this page, the markup alone is insufficient.
  if (!deadline || !posting.title || (posting.directApply!==true && !hasOfficialApplicationForm(html,policy.origin))) {
    return {outcome:"unavailable"};
  }
  const requisition = String(posting.identifier?.value || posting.identifier || "").trim();
  const location = Array.isArray(posting.jobLocation) ? (posting.jobLocation.length===1 ? posting.jobLocation[0] : null) : posting.jobLocation;
  return {
    city:location?.address?.addressLocality,
    country:location?.address?.addressCountry?.name || location?.address?.addressCountry,
    description:posting.description,
    outcome:"open",publication,deadline,application:link,canonical,title:posting.title,company:employer.name,
    requisition:/^[\w .:/-]{1,100}$/.test(requisition) ? requisition : null,
  };
}
