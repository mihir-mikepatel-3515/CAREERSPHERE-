import "server-only";
import { generateAI } from "@/lib/server/ai/aiRouter";
import { stripMarkup } from "./normalize.js";
import { buildCompatibilityReport, resolveCompatibilitySuggestions } from "./compatibility-report.mjs";
import { resolveProfileLocation, scoreVacancy } from "./intelligence-server";

const officialSources = new Set(["greenhouse","lever","ashby","smartrecruiters","jobtech","teaching-vacancies"]);
const detailFields = "id,title,company,status,closed_at,source,verification_status,original_posted_at,last_verified_at,expires_at,requirements,skills,remote,city,state,country,category,salary_min,salary_max,currency,workplace_lat,workplace_lon,apply_url,source_content,employer:job_employers(status)";

export async function loadCompatibilityVacancy(db,id) {
  const {data,error} = await db.from("jobs").select(detailFields).eq("id",id).maybeSingle();
  if (error) throw error;
  return data;
}

async function officialDescription(db,job) {
  if (["cross-verified","admin-reviewed"].includes(job.verification_status)) {
    const {data,error} = await db.from("job_verification_history").select("evidence")
      .eq("job_id",job.id).in("decision",["cross-verified","admin-reviewed"]).not("evidence->>provider","is",null)
      .order("id",{ascending:false}).limit(1).maybeSingle();
    if (error) throw error;
    if (data?.evidence?.url===job.apply_url && Date.parse(data.evidence.publishedAt)===Date.parse(job.original_posted_at)) {
      return stripMarkup(data.evidence.requirementsDescription || "");
    }
  }
  if (officialSources.has(job.source) && ["employer","government","admin-reviewed"].includes(job.verification_status)) {
    return stripMarkup(job.source_content?.description || "");
  }
  return "";
}

export async function compatibilitySnapshot(db,profile,job,settings,{requireVisible = false} = {}) {
  if (!profile || !job || (requireVisible && job.employer?.status==="blocked")) return null;
  if (profile.preferences.distance && !job.remote) {
    const origin = await resolveProfileLocation(db,profile.preferences.locations[0]);
    if (origin) {
      const {data,error} = await db.rpc("job_workplace_distance",{p_job:job.id,p_lat:origin.lat,p_lon:origin.lon});
      if (error) throw error;
      job.profile_km = data;
    }
  }
  const scored = scoreVacancy(job,profile,settings);
  const match = {...scored,visible:scored.visible && settings.enabled};
  if (requireVisible && !match.visible) return null;
  const description = match.checks.vacancy ? await officialDescription(db,job) : "";
  return {title:job.title,company:job.company,match,description,
    evidence:buildCompatibilityReport(job,profile.data || {},match,settings.weights,description)};
}

export function compatibilitySuggestions(snapshot,profile,userId,signal) {
  return resolveCompatibilitySuggestions(snapshot,profile,userId,signal,generateAI);
}
