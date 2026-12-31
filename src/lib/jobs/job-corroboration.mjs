import { normalized } from "./intelligence.mjs";
import { classifyOfficialVacancy,officialVacancyRequest,verifiedPostingEvidence } from "./job-verification.mjs";
import { recruitmentUrl } from "./verification.mjs";

export const mirrorProviders = [
  "arbeitnow","jobicy","remotejobs","remoteok","remotive","themuse","weworkremotely",
  "adzuna","jooble","freelancer","upwork","naukri","ncs","anubandham","rss",
];

export function officialPostingFromLink(link) {
  const url = recruitmentUrl(link);
  if (!url) return null;
  const path = url.pathname.replace(/\/$/,"");
  const greenhouse = ["boards.greenhouse.io","job-boards.greenhouse.io"].includes(url.hostname) &&
    path.match(/^\/([\w-]{1,70})\/jobs\/(\d{1,30})$/);
  const smart = url.hostname === "jobs.smartrecruiters.com" &&
    path.match(/^\/([\w-]{1,70})\/(\d{1,30})(?:-[\w-]+)?$/);
  const match = greenhouse || smart;
  if (!match) return null;
  const source = greenhouse ? "greenhouse" : "smartrecruiters";
  return {source,external_id:`${match[1]}:${match[2]}`,source_url:url.href};
}

const unspecifiedPlace = new Set(["","remote","worldwide","location not specified","not specified"]);
const countryNames = new Intl.DisplayNames(["en"],{type:"region",fallback:"none"});
function country(value) {
  const text = normalized(value);
  if (unspecifiedPlace.has(text)) return null;
  return /^[a-z]{2}$/.test(text) ? normalized(countryNames.of(text.toUpperCase()) || text) : text;
}

export function evaluateCorroboration(job,official,status,payload,now = new Date()) {
  const result = classifyOfficialVacancy(official,status,payload);
  if (result !== "open") return {outcome:result === "closed" ? "official-closed" : result};
  const employer = payload.company_name || payload.company?.name;
  const title = payload.title || payload.name;
  if (!employer || !title || normalized(employer) !== normalized(job.company) || normalized(title) !== normalized(job.title)) {
    return {outcome:"conflicting"};
  }
  const city = payload.location?.city || (official.source === "greenhouse" ? payload.location?.name?.split(",")[0] : null);
  if ((city && !unspecifiedPlace.has(normalized(job.city)) && normalized(city) !== normalized(job.city)) ||
      (country(payload.location?.country) && country(job.country) && country(payload.location.country) !== country(job.country))) {
    return {outcome:"conflicting"};
  }
  const evidence = verifiedPostingEvidence(official,payload,now);
  if (!evidence.publication || !evidence.application) return {outcome:"undated"};
  const differs = (saved,confirmed) => saved && confirmed && Math.abs(Date.parse(saved)-Date.parse(confirmed))>=86400000;
  if (differs(job.original_posted_at,evidence.publication) || differs(job.expires_at,evidence.deadline)) {
    return {outcome:"conflicting"};
  }
  if (evidence.deadline && Date.parse(evidence.deadline)<=now.getTime()) return {outcome:"official-closed"};
  if (job.expires_at && Date.parse(job.expires_at)<=now.getTime()) return {outcome:"publisher-expired"};
  return {outcome:"corroborated",...evidence};
}

export async function corroborateVacancy(db,{jobId,link,actor}) {
  const official = officialPostingFromLink(link);
  if (!official) return {outcome:"unsupported-link"};
  const {data:job,error} = await db.from("jobs")
    .select("id,source,title,company,city,country,status,verification_status,closed_at,original_posted_at,expires_at,requirements,apply_url,updated_at")
    .eq("id",jobId).maybeSingle();
  if (error) throw error;
  if (!job || !mirrorProviders.includes(job.source) || job.status !== "active" || job.closed_at ||
      !["pending","cross-verified","admin-reviewed"].includes(job.verification_status)) return {outcome:"not-eligible"};
  let approved = false;
  let linked = false;
  if (["admin-reviewed","cross-verified"].includes(job.verification_status)) {
    const prior = await db.from("job_verification_history").select("evidence").eq("job_id",jobId)
      .in("decision",["cross-verified","admin-reviewed"]).not("evidence->>provider","is",null).order("id",{ascending:false}).limit(1).maybeSingle();
    if (prior.error) throw prior.error;
    const confirmed = canonicalRecruitmentUrl(prior.data?.evidence?.url);
    linked = Boolean(confirmed);
    approved = linked && job.verification_status === "admin-reviewed";
    if (linked && (confirmed !== canonicalRecruitmentUrl(job.apply_url) ||
        prior.data.evidence.provider !== official.source || prior.data.evidence.posting !== official.external_id)) {
      return {outcome:"not-eligible"};
    }
  }
  let evidence;
  try {
    const response = await fetch(officialVacancyRequest(official),{
      headers:{Accept:"application/json"},redirect:"manual",signal:AbortSignal.timeout(6500),cache:"no-store",
    });
    const payload = response.ok ? await response.json().catch(() => null) : null;
    if (!response.ok) await response.body?.cancel();
    evidence = evaluateCorroboration(job,official,response.status,payload);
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
  const cutoff = evidence.deadline && job.expires_at ?
    (Date.parse(evidence.deadline)<Date.parse(job.expires_at) ? evidence.deadline : job.expires_at) :
    evidence.deadline || job.expires_at;
  const saved = await db.rpc("review_job_intelligence",{
    p_id:job.id,p_actor:actor,p_revision:job.updated_at,
    p_patch:{
      verification_status:approved ? "admin-reviewed" : "cross-verified",original_posted_at:evidence.publication,
      expires_at:cutoff,apply_url:evidence.application,canonical_url:evidence.canonical,
      requirements:approved ? job.requirements : {...job.requirements,requiresReview:true},
      evidence:{provider:official.source,posting:official.external_id,url:evidence.application,
        publishedAt:evidence.publication,deadline:evidence.deadline},
    },
    p_note:approved ? "Previously approved posting rechecked against the employer ATS." :
      "Employer ATS corroborated the posting. Mandatory requirements still require review.",
  });
  if (saved.error) throw saved.error;
  return saved.data ? {...evidence,outcome:approved ? "rechecked" : evidence.outcome} : {outcome:"stale"};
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
