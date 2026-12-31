import "server-only";
import { collectMatchingVacancies,getMatchingSettings,resolveProfileLocation,scoreVacancy } from "./intelligence-server";
import { preferencesSchema } from "./intelligence.mjs";

export async function authorizedPreviewProfile(db,id) {
  const {data,error} = await db.from("job_preview_profiles").select(
    "profile_id,career_profiles!inner(id,profile_data,status,job_preferences(preferences))"
  ).eq("profile_id",id).eq("career_profiles.status","available").maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const profile = data.career_profiles;
  return {id:profile.id,data:profile.profile_data,preferences:preferencesSchema.parse(profile.job_preferences?.preferences || {})};
}

export async function previewMatching(db,profileId,jobId,settings) {
  const [profile,result] = await Promise.all([
    authorizedPreviewProfile(db,profileId),
    db.from("jobs").select("id,title,company,status,closed_at,source,verification_status,original_posted_at,last_verified_at,expires_at,requirements,skills,remote,city,state,country,category,salary_min,salary_max,currency,workplace_lat,workplace_lon")
      .eq("id",jobId).maybeSingle(),
  ]);
  if (result.error) throw result.error;
  if (!profile || !result.data) return null;
  const job = result.data;
  if (profile.preferences.distance && !job.remote) {
    const origin = await resolveProfileLocation(db,profile.preferences.locations[0]);
    if (origin) {
      const {data:distance,error} = await db.rpc("job_workplace_distance",{
        p_job:job.id,p_lat:origin.lat,p_lon:origin.lon,
      });
      if (error) throw error;
      job.profile_km = distance;
    }
  }
  const match = scoreVacancy(job,profile,settings);
  return {title:job.title,company:job.company,match:{...match,visible:match.visible && settings.enabled}};
}

export async function recalculateNextPreview(db, signal) {
  const {data,error} = await db.rpc("claim_job_match_recalculation");
  if (error) throw error;
  const request = data?.[0];
  if (!request) return;
  const started = performance.now();
  let status = "stale";
  let total = null;
  try {
    const [profile,config] = await Promise.all([authorizedPreviewProfile(db,request.profile_id),getMatchingSettings()]);
    if (profile && config.revision === request.revision) {
      const {matching} = await collectMatchingVacancies(db,profile,config.settings,{}, {}, signal);
      const latest = await getMatchingSettings();
      if (latest.revision === request.revision) {
        status = "completed";
        total = matching.length;
      }
    }
  } catch { status = "failed"; }
  const update = await db.from("job_match_recalculations").update({
    status,eligible_total:total,duration_ms:Math.round(performance.now()-started),finished_at:new Date().toISOString(),
  }).eq("id",request.id).eq("started_at",request.started_at).eq("status","running");
  if (update.error) throw update.error;
}
