import "server-only";
import { collectMatchingVacancies,getMatchingSettings } from "./intelligence-server";
import { compatibilitySnapshot,loadCompatibilityVacancy } from "./compatibility-server";
import { preferencesSchema } from "./intelligence.mjs";

export async function authorizedPreviewProfile(db,id) {
  const {data,error} = await db.rpc("job_authorized_compatibility_profile",{p_id:id});
  if (error) throw error;
  return data ? {...data,preferences:preferencesSchema.parse(data.preferences)} : null;
}

export async function previewMatching(db,profileId,jobId,settings) {
  const started = performance.now();
  const [profile,job] = await Promise.all([authorizedPreviewProfile(db,profileId),loadCompatibilityVacancy(db,jobId)]);
  const snapshot = await compatibilitySnapshot(db,profile,job,settings);
  if (!snapshot) return null;
  const {description: _description,...report} = snapshot;
  return {...report,elapsedMs:Math.round(performance.now()-started)};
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
