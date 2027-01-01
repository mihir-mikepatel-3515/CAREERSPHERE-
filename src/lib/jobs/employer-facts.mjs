import { z } from "zod";
import { stripMarkup } from "./normalize.js";
import { normalized } from "./intelligence.mjs";
import { recruitmentUrl } from "./verification.mjs";

export function employerUrl(input) {
  if (typeof input !== "string" || input.length > 1000) return null;
  const url = URL.parse(input);
  if (!url || !recruitmentUrl(url.origin + "/employer") || url.protocol !== "https:" ||
      url.username || url.password || url.port || url.hash) return null;
  return url;
}

const clean = (value, cap = 200) => typeof value === "string" ? stripMarkup(value).slice(0,cap) : "";
const list = value => Array.isArray(value) ? value : value == null ? [] : [value];
const labels = value => [...new Set(list(value).map(item=>clean(item?.name || item)).filter(Boolean))].slice(0,20);

export const employerFactsSchema = z.object({
  description:z.string().trim().max(1500).optional(),industry:z.string().trim().max(160).optional(),
  type:z.string().trim().max(100).optional(),size:z.string().trim().max(100).optional(),
  founded:z.string().regex(/^\d{4}$/).optional(),headquarters:z.string().trim().max(200).optional(),
  locations:z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  products:z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  technologies:z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  benefits:z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  application:z.string().trim().max(600).optional(),contact:z.string().trim().max(240).optional(),
  careers:z.string().refine(employerUrl).optional(),logo:z.string().refine(employerUrl).optional(),
  social:z.array(z.string().refine(employerUrl)).max(10).optional(),
}).strict();

function organizations(value,depth = 0) {
  if (depth>8 || !value || typeof value!=="object") return [];
  if (Array.isArray(value)) return value.slice(0,100).flatMap(item=>organizations(item,depth+1));
  const types = list(value["@type"]).map(type=>String(type).split("/").at(-1));
  return [...(types.some(type=>["Organization","Corporation","LocalBusiness","GovernmentOrganization","EducationalOrganization","NGO"].includes(type)) ? [value] : []),
    ...organizations(value["@graph"],depth+1)];
}

function address(value) {
  if (typeof value==="string") return clean(value);
  return clean([value?.addressLocality,value?.addressRegion,value?.addressCountry?.name || value?.addressCountry].filter(item=>typeof item==="string").join(", "));
}

export function extractEmployerFacts(html,expectedName,website) {
  const origin = employerUrl(website)?.origin;
  if (!origin || typeof html!=="string") return {outcome:"unavailable"};
  const entries = [];
  for (const [,attributes,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(attributes)) continue;
    try { entries.push(...organizations(JSON.parse(body))); } catch { /* Invalid metadata does not establish identity. */ }
  }
  const sameOrigin = entries.filter(node=>employerUrl(node.url)?.origin===origin);
  const identity = sameOrigin.filter(node=>normalized(node.name)===normalized(expectedName) ||
    normalized(node.legalName)===normalized(expectedName) || list(node.alternateName).some(name=>normalized(name)===normalized(expectedName)));
  const descriptive = identity.filter(node=>typeof node.description==="string" && node.description.trim());
  const node = identity.length===1 ? identity[0] :
    descriptive.length===1 && identity.every(peer=>normalized(peer.name)===normalized(descriptive[0].name) &&
      (!peer.legalName || normalized(peer.legalName)===normalized(descriptive[0].legalName))) ? descriptive[0] : null;
  if (!node) return {outcome:sameOrigin.length ? "conflicting" : "unavailable"};
  const size = node.numberOfEmployees?.value ?? node.numberOfEmployees;
  const founded = clean(node.foundingDate).match(/^\d{4}(?=-|$)/)?.[0];
  const logo = employerUrl(node.logo?.url || node.logo);
  const careers = employerUrl(node.careers);
  const locations = list(node.location).map(location=>address(location?.address || location)).filter(Boolean).slice(0,20);
  const social = list(node.sameAs).flatMap(value=>{
    const url = employerUrl(value);
    return url && /^(?:(?:www)\.)?(linkedin\.com|github\.com|youtube\.com|facebook\.com|instagram\.com|x\.com)$/.test(url.hostname) &&
      url.pathname!=="/" ? [url.href] : [];
  }).slice(0,10);
  const values = {description:clean(node.description,1500),industry:clean(node.industry,160),
    type:clean(list(node["@type"])[0],100),size:typeof size==="number" && Number.isInteger(size) && size>0 ? String(size) : "",
    founded,headquarters:address(node.address),locations,
    products:labels(node.makesOffer?.itemOffered || list(node.makesOffer).map(offer=>offer?.itemOffered)),
    technologies:labels(node.knowsAbout),contact:clean(node.contactPoint?.email || node.email || node.contactPoint?.telephone || node.telephone,240),
    ...(logo?.origin===origin ? {logo:logo.href} : {}),...(careers?.origin===origin ? {careers:careers.href} : {}),social};
  return {outcome:"verified",facts:employerFactsSchema.parse(Object.fromEntries(Object.entries(values).filter(([,value])=>value?.length)))};
}

export function employerWarnings(employer,job) {
  const result = [];
  if (employer?.status==="blocked") result.push("This employer is blocked. Do not use application links from this page.");
  if (employer?.status==="rejected") result.push("Employer verification was rejected. Confirm the employer independently.");
  if (!employer || employer.status==="pending") result.push("Independent company verification is pending.");
  if (!job) return result;
  const apply = recruitmentUrl(job.apply_url);
  const publisher = recruitmentUrl(job.source_url);
  if (!apply || ["suspicious","conflicting","pending"].includes(job.verification_status)) {
    result.push("The application destination or vacancy evidence could not be confirmed.");
  }
  if (job.verification_status==="conflicting") result.push("The vacancy has conflicting verification evidence.");
  if (employer && normalized(employer.name)!==normalized(job.company)) result.push("The employer name differs from the listing.");
  if (apply && /(?:^|\.)(?:bit\.ly|tinyurl\.com|t\.co|linktr\.ee|forms\.gle)$/.test(apply.hostname)) result.push("The application uses a shortened or intermediary address. Verify its destination independently.");
  if (apply?.hostname.split(".").some(label=>label.startsWith("xn--"))) {
    result.push("The application domain contains internationalized characters. Compare the address with the employer’s official links.");
  }
  const listing = job.source_content?.description || job.snippet || "";
  if (/(?:required|must)\s+(?:to\s+)?pay\b.{0,65}\b(?:fee|deposit|training)|\b(?:application|processing|recruitment) fee\s+(?:is\s+)?required/i.test(listing)) {
    result.push("The listing mentions a required payment. Confirm independently before sending money or documents.");
  }
  if (apply && publisher && apply.hostname!==publisher.hostname && !["employer","government","cross-verified","admin-reviewed"].includes(job.verification_status)) {
    result.push("The publisher and application use different domains and their relationship is unconfirmed.");
  }
  return result;
}

export function summarizeEmployerFit(facts, matchingSkills, transferableCount) {
  if (!facts.technologies?.length) return "The employer has not verified any technologies, so there is no technology evidence to compare with your profile.";
  if (matchingSkills.length) {
    return `Your approved profile documents ${matchingSkills.join(", ")}, which the employer lists. Check the individual vacancy for its requirements.`;
  }
  return transferableCount
    ? "Your profile includes potentially transferable skills. Confirm with the employer whether those skills apply to the specific role."
    : "No direct technology overlap was found in the available evidence. Review vacancy requirements for other ways your experience might apply.";
}

export async function rankEmployerPreparation(questions,candidate,generate) {
  const fallback = {method:"rules",questions:questions.slice(0,4).map(item=>item.text)};
  if (questions.length<2) return fallback;
  const schema = z.object({ids:z.array(z.number().int().nonnegative()).max(4)}).strict();
  try {
    const answer = await generate(schema,{...candidate,options:questions.map(({topic},id)=>({id,topic}))});
    if (answer.provider==="rules") return fallback;
    const {ids} = schema.parse(JSON.parse(answer.text));
    if (ids.length && ids.length===new Set(ids).size && ids.every(id=>id<questions.length)) {
      return {method:"ai",questions:ids.map(id=>questions[id].text)};
    }
  } catch { /* Rules return only the existing, grounded prompts. */ }
  return fallback;
}
