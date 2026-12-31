import { createHash } from "node:crypto";
import { configuredEmployerBoards } from "./employer-boards.mjs";
import { employerPostingPolicies,evaluateEmployerMarkup,postingPolicy,readEmployerMarkup } from "./employer-jobposting.mjs";
import { normalized } from "./intelligence.mjs";
import { classifyOfficialVacancy,officialPostingRecord,officialVacancyRequest,verifiedPostingEvidence } from "./job-verification.mjs";
import { stripMarkup } from "./normalize.js";
import { canonicalRecruitmentUrl,extractRequirements,recruitmentUrl } from "./verification.mjs";

export const mirrorProviders = [
  "arbeitnow","jobicy","remotejobs","remoteok","remotive","themuse","weworkremotely",
  "adzuna","jooble","freelancer","upwork","naukri","ncs","anubandham","rss",
];

const preservePublisherApplication = new Set(["jobicy","remoteok","remotive"]);

export function officialPostingFromLink(link) {
  const url = recruitmentUrl(link);
  if (!url) return null;
  const path = url.pathname.replace(/\/$/,"");
  const greenhouse = ["boards.greenhouse.io","job-boards.greenhouse.io"].includes(url.hostname) &&
    path.match(/^\/([\w-]{1,70})\/jobs\/(\d{1,30})$/);
  const smart = url.hostname === "jobs.smartrecruiters.com" &&
    path.match(/^\/([\w-]{1,70})\/(\d{1,30})(?:-[\w-]+)?$/);
  const lever = ["jobs.lever.co","jobs.eu.lever.co"].includes(url.hostname) &&
    path.match(/^\/([\w-]{1,70})\/([a-f0-9-]{36})(?:\/apply)?$/i);
  const ashby = url.hostname === "jobs.ashbyhq.com" &&
    path.match(/^\/([\w-]{1,70})\/([a-f0-9-]{36})(?:\/application)?$/i);
  const match = greenhouse || smart || lever || ashby;
  if (!match) return null;
  const source = greenhouse ? "greenhouse" : smart ? "smartrecruiters" : lever ? "lever" : "ashby";
  if (lever || ashby) url.pathname = `/${match[1]}/${match[2]}`;
  const official = {source,external_id:`${match[1]}:${match[2]}`,source_url:url.href};
  return officialVacancyRequest(official) ? official : null;
}

// Removing a workplace label from the title still leaves location and workplace to be verified independently.
const roleTitle = value => normalized(String(value || "").replace(/\s*\((?:remote|hybrid|on-site)\)\s*$/i,""));

const unspecifiedPlace = new Set(["","remote","worldwide","location not specified","not specified"]);
const countryNames = new Intl.DisplayNames(["en"],{type:"region",fallback:"none"});
function country(value) {
  const text = normalized(value);
  if (unspecifiedPlace.has(text)) return null;
  return /^[a-z]{2}$/.test(text) ? normalized(countryNames.of(text.toUpperCase()) || text) : text;
}

function checkEvidence(job,evidence,now) {
  if (!evidence.company || !evidence.title || normalized(evidence.company) !== normalized(job.company) ||
      roleTitle(evidence.title) !== roleTitle(job.title)) return {outcome:"conflicting"};
  const city = evidence.city;
  if ((city && !unspecifiedPlace.has(normalized(job.city)) && roleTitle(city) !== roleTitle(job.city)) ||
      (country(evidence.country) && country(job.country) && country(evidence.country) !== country(job.country)) ||
      (job.source_content?.requisition && evidence.requisition &&
        normalized(job.source_content.requisition)!==normalized(evidence.requisition))) return {outcome:"conflicting"};
  if (!evidence.publication || !evidence.application) return {outcome:"undated"};
  const differs = (saved,confirmed) => saved && confirmed && Math.abs(Date.parse(saved)-Date.parse(confirmed))>=86400000;
  if (differs(job.original_posted_at,evidence.publication) || differs(job.expires_at,evidence.deadline)) {
    return {outcome:"conflicting"};
  }
  if (evidence.deadline && Date.parse(evidence.deadline)<=now.getTime()) return {outcome:"official-closed"};
  if (job.expires_at && Date.parse(job.expires_at)<=now.getTime()) return {outcome:"publisher-expired"};
  const {description,...facts} = evidence;
  const plainDescription = stripMarkup(typeof description === "string" ? description : "");
  return {...facts,outcome:"corroborated",officialDescription:plainDescription.slice(0,6000),
    requirementsVersion:plainDescription ? createHash("sha256").update(plainDescription).digest("hex") : null,
    suggestedRequirements:plainDescription ? extractRequirements({description:plainDescription,location:evidence.city || ""}) : {}};

}

export function evaluateCorroboration(job,official,status,payload,now = new Date()) {
  const [board,postingId] = official.external_id.split(":");
  const configured = official.source==="lever" || official.source==="ashby";
  const trustedCompany = configured ? configuredEmployerBoards(official.source).find(([id]) => id.toLowerCase()===board.toLowerCase())?.[1] : null;
  if (configured && normalized(trustedCompany)!==normalized(job.company)) return {outcome:"unconfigured-employer"};
  const greenhouseSite = official.source === "greenhouse" ? recruitmentUrl(payload?.absolute_url) : null;
  const identity = greenhouseSite?.searchParams.get("gh_jid")===postingId ?
    {...official,source_url:greenhouseSite.href} : official;
  const result = classifyOfficialVacancy(identity,status,payload);
  if (result !== "open") return {outcome:result === "closed" ? "official-closed" : result};
  const row = officialPostingRecord(official,payload);
  const evidence = verifiedPostingEvidence(official,payload,now);
  return checkEvidence(job,{
    ...evidence,company:row.company_name || row.company?.name || trustedCompany,title:row.title || row.name || row.text,
    description:row.descriptionPlain || row.descriptionBodyPlain || row.content ||
      row.jobAd?.sections?.qualifications?.text || row.description,
    city:row.address?.postalAddress?.addressLocality || row.location?.city || (official.source === "greenhouse" ? row.location?.name?.split(",")[0] : null),
    country:row.address?.postalAddress?.addressCountry || row.location?.country,requisition:row.requisition_id || row.requisitionId || postingId,
  },now);
}

async function fetchCorroboration(job,official,policy) {
  if (policy) {
    const now = new Date();
    const evidence = evaluateEmployerMarkup(official.source_url,policy,await readEmployerMarkup(official.source_url,policy),now);
    return evidence.outcome === "open" ? checkEvidence(job,evidence,now) : evidence;
  }
  const response = await fetch(officialVacancyRequest(official),{
    headers:{Accept:"application/json"},redirect:"manual",signal:AbortSignal.timeout(6500),cache:"no-store",
  });
  const payload = response.ok ? await response.json().catch(() => null) : null;
  if (!response.ok) await response.body?.cancel();
  return evaluateCorroboration(job,official,response.status,payload);
}

export async function corroborateVacancy(db,{jobId,link,actor}) {
  const {data:job,error} = await db.from("jobs")
    .select("id,source,title,company,city,country,source_url,status,verification_status,closed_at,original_posted_at,expires_at,requirements,apply_url,source_content,updated_at")
    .eq("id",jobId).maybeSingle();
  if (error) throw error;
  if (!job || !mirrorProviders.includes(job.source) || job.status !== "active" || job.closed_at ||
      !["pending","cross-verified","admin-reviewed"].includes(job.verification_status)) return {outcome:"not-eligible"};
  const ats = officialPostingFromLink(link);
  const policy = ats ? null : postingPolicy(link,job.company);
  const official = ats || (policy ? {
    source:"jobposting",external_id:canonicalRecruitmentUrl(link),source_url:recruitmentUrl(link).href,
  } : null);
  if (!official) return {outcome:"unsupported-link"};
  let approved = false;
  let linked = false;
  let priorRequirementsVersion;
  if (["admin-reviewed","cross-verified"].includes(job.verification_status)) {
    const prior = await db.from("job_verification_history").select("evidence").eq("job_id",jobId)
      .in("decision",["cross-verified","admin-reviewed"]).not("evidence->>provider","is",null).order("id",{ascending:false}).limit(1).maybeSingle();
    if (prior.error) throw prior.error;
    const confirmed = canonicalRecruitmentUrl(prior.data?.evidence?.url);
    linked = Boolean(confirmed);
    priorRequirementsVersion = prior.data?.evidence?.requirementsVersion;
    approved = linked && job.verification_status === "admin-reviewed";
    if (linked && (confirmed !== canonicalRecruitmentUrl(job.apply_url) ||
        prior.data.evidence.provider !== official.source || prior.data.evidence.posting !== official.external_id)) {
      return {outcome:"not-eligible"};
    }
  }
  let evidence;
  try {
    evidence = await fetchCorroboration(job,official,policy);
  } catch {
    return {outcome:"unavailable"};
  }
  if (evidence.outcome !== "corroborated") {
    if (linked && ["official-closed","conflicting"].includes(evidence.outcome)) {
      const closed = evidence.outcome === "official-closed";
      const saved = await db.rpc("review_job_intelligence",{
        p_id:job.id,p_actor:actor,p_revision:job.updated_at,
        p_patch:closed ? {verification_status:"expired",status:"expired",closed_at:new Date().toISOString()} :
          {verification_status:"conflicting"},
        p_note:"The previously corroborated employer posting no longer confirms this vacancy.",
      });
      if (saved.error) throw saved.error;
      if (!saved.data) return {outcome:"stale"};
    }
    return evidence;
  }
  const requiresReview = approved && Boolean(priorRequirementsVersion) && priorRequirementsVersion!==evidence.requirementsVersion;
  if (requiresReview) approved = false;
  const cutoff = evidence.deadline && job.expires_at ?
    (Date.parse(evidence.deadline)<Date.parse(job.expires_at) ? evidence.deadline : job.expires_at) :
    evidence.deadline || job.expires_at;
  const candidateApplication = preservePublisherApplication.has(job.source) ? recruitmentUrl(job.source_url)?.href : evidence.application;
  if (!candidateApplication) return {outcome:"conflicting"};
  const saved = await db.rpc("review_job_intelligence",{
    p_id:job.id,p_actor:actor,p_revision:job.updated_at,
    p_patch:{
      verification_status:approved ? "admin-reviewed" : "cross-verified",original_posted_at:evidence.publication,
      expires_at:cutoff,apply_url:candidateApplication,canonical_url:evidence.canonical,
      requirements:approved ? job.requirements : {...job.requirements,requiresReview:true},
      evidence:{provider:official.source,posting:official.external_id,url:candidateApplication,employerApplication:evidence.application,officialLink:official.source_url,
        publishedAt:evidence.publication,deadline:evidence.deadline,requisition:evidence.requisition || null,
        requirementsVersion:evidence.requirementsVersion,requirementsDescription:evidence.officialDescription},
    },
    p_note:requiresReview ? "The employer description changed. Review the current mandatory requirements before approval." :
      approved ? "Previously approved posting rechecked against the official employer source." :
      "The official employer source corroborated the posting. Mandatory requirements still require review.",
  });
  if (saved.error) throw saved.error;
  return saved.data ? {...evidence,candidateApplication,outcome:approved ? "rechecked" : evidence.outcome} : {outcome:"stale"};
}

export async function discoverEmployerPostings(db,jobId,requisition) {
  const {data:job,error} = await db.from("jobs").select("source,title,company,apply_url,canonical_url,source_content")
    .eq("id",jobId).maybeSingle();
  if (error) throw error;
  if (!job || !mirrorProviders.includes(job.source)) return null;
  const {data:matches,error:lookupError} = await db.from("jobs")
    .select("source,external_id,source_url,apply_url,canonical_url,source_content,original_posted_at,last_verified_at")
    .eq("company",job.company).eq("title",job.title).eq("status","active")
    .in("source",["greenhouse","smartrecruiters","ashby","lever"])
    .eq("verification_status","employer").order("last_verified_at",{ascending:false}).limit(40);
  if (lookupError) throw lookupError;
  const expected = normalized(requisition || job.source_content?.requisition);
  const candidates = new Map();
  const sourceContent = job.source_content?.description || "";
  // Publisher references are leads. Only the official board or an authorized employer page can verify one.
  const references = sourceContent.match(/https:\/\/[^\s"'<>]+/gi)?.slice(0,50) || [];
  for (const value of [job.canonical_url,job.apply_url,...references]) {
    const official = officialPostingFromLink(value?.replace(/[),.;]+$/,""));
    if (!official) continue;
    const postingId = official.external_id.split(":")[1];
    if (expected && normalized(postingId)!==expected) continue;
    const link = canonicalRecruitmentUrl(official.source_url);
    candidates.set(link,{link,provider:official.source,requisition:postingId,
      canonicalMatch:canonicalRecruitmentUrl(job.canonical_url)===link});
  }
  for (const match of matches) {
    let official = officialPostingFromLink(match.apply_url) || officialPostingFromLink(match.source_url);
    if (!official && match.source==="greenhouse" && /^[\w-]{1,70}:\d+$/.test(match.external_id) &&
        officialVacancyRequest(match)) {
      const [board,id] = match.external_id.split(":");
      official = officialPostingFromLink(`https://job-boards.greenhouse.io/${board}/jobs/${id}`);
    }
    if (!official) continue;
    const id = match.source_content?.requisition || official.external_id.split(":")[1];
    if (expected && normalized(id)!==expected && normalized(official.external_id.split(":")[1])!==expected) continue;
    const link = canonicalRecruitmentUrl(official.source_url);
    candidates.set(link,{link,provider:official.source,requisition:id,publication:match.original_posted_at,
      canonicalMatch:job.canonical_url!=null && match.canonical_url===job.canonical_url});
  }
  return {
    suggestions:[...candidates.values()].sort((a,b)=>Number(b.canonicalMatch)-Number(a.canonicalMatch)).slice(0,10),
    authorizedDomains:employerPostingPolicies().filter(policy=>normalized(policy.company)===normalized(job.company)).map(policy=>policy.origin),
  };
}

export async function recheckCorroboratedVacancy(db) {
  const {data,error} = await db.rpc("claim_corroboration_recheck");
  if (error) throw error;
  const claim = data?.[0];
  if (!claim) return false;
  const result = await corroborateVacancy(db,{jobId:claim.job_id,link:claim.link,actor:null});
  const outcomes = {corroborated:"open",rechecked:"open","official-closed":"closed",conflicting:"conflicting"};
  const outcome = outcomes[result.outcome] || "unavailable";
  const time = Date.now();
  const updated = await db.from("job_verification_checks").update({
    outcome,checked_at:new Date(time).toISOString(),
    next_check_at:new Date(time+(outcome === "open" ? 86400000 : 3600000)).toISOString(),
  }).eq("job_id",claim.job_id).eq("attempt_id",claim.attempt_id).eq("outcome","processing");
  if (updated.error) throw updated.error;
  return true;
}
