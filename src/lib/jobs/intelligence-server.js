import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaults, preferencesSchema, assessVacancy, rankVacancies, matchesStrictFilters, normalized } from "./intelligence.mjs";
import { embeddingVersion, queryEmbedding } from "./job-embeddings";
import { haversineKm, findLocationMatch } from "./gujarat-locations.mjs";

export async function getMatchingSettings() {
  const { data, error } = await createSupabaseAdminClient().from("job_matching_settings")
    .select("settings,revision,updated_at").eq("singleton",true).maybeSingle();
  if (error) throw error;
  return { settings: data?.settings || defaults, revision: data?.revision || 0, updatedAt: data?.updated_at || null };
}

export async function selectedCareerProfile(db, userId) {
  const fetchSelection = () => db.from("user_preferences").select("active_profile_id,updated_at").eq("user_id",userId).maybeSingle();
  const selection = await fetchSelection();
  if (selection.error) throw selection.error;
  if (!selection.data?.active_profile_id) return null;
  const id = selection.data.active_profile_id;
  const [profile, live, preferences] = await Promise.all([
    db.from("career_profiles").select("id,profile_name,profile_data,updated_at").eq("user_id",userId).eq("id",id).eq("status","available").maybeSingle(),
    db.from("user_data").select("data,updated_at").eq("user_id",userId).eq("data_key",`careersphere-profile-${userId}`).maybeSingle(),
    db.from("job_preferences").select("preferences").eq("profile_id",id).eq("user_id",userId).maybeSingle(),
  ]);
  const current = await fetchSelection();
  if (profile.error || live.error || preferences.error || current.error) throw profile.error || live.error || preferences.error || current.error;
  if (!profile.data || current.data?.active_profile_id !== id || current.data?.updated_at !== selection.data.updated_at) return null;
  const changedAfterSelection = live.data && live.data.updated_at >= selection.data.updated_at;
  return { id, name:profile.data.profile_name, data:changedAfterSelection ? live.data.data : profile.data.profile_data,
    preferences:preferencesSchema.parse(preferences.data?.preferences || {}) };
}

export async function recommendJobs({ db, userId, filters, cities, signal, cursor, offset }) {
  const start = performance.now();
  const [profile, config] = await Promise.all([selectedCareerProfile(db,userId),getMatchingSettings()]);
  const { settings } = config;
  const result = { jobs:[], total:0, nextCursor:null, profileId:profile?.id || null, refreshSeconds:settings.refreshSeconds };
  if (!profile || !settings.enabled) return { ...result, disabled:!settings.enabled, reason:"profile-or-settings" };
  const admin = createSupabaseAdminClient();
  const verifiedFilters = { ...filters, maximumAge:settings.maximumAge };
  if (verifiedFilters.city) verifiedFilters.city = normalized(verifiedFilters.city);
  if (verifiedFilters.location) verifiedFilters.location = normalized(verifiedFilters.location);
  const prefs = profile.preferences;
  const now = new Date();
  const matching = [];
  const vector = await queryEmbedding(filters.q,signal);
  const args = {f:verifiedFilters,cities,query_vector:vector,embedding_model:embeddingVersion};
  for (let first = 0; first < 2500; first += 250) {
    const { data, error } = await admin.rpc("discover_hybrid_jobs",{...args,start_at:first}).abortSignal(signal);
    if (error) throw error;
    for (const job of data.slice(0,250)) {
      if (!matchesStrictFilters(job,filters)) continue;
      if (prefs.distance && !job.remote) {
        const target = findLocationMatch(prefs.locations[0]);
        const distance = target && job.workplace_lat != null && job.workplace_lon != null
          ? haversineKm(target.lat, target.lon, job.workplace_lat, job.workplace_lon) : null;
        if (distance === null || distance > prefs.distance) continue;
        job.km = distance;
      }
      const match = assessVacancy(job,profile.data || {},prefs,{...settings, minimumScore:Math.max(settings.minimumScore,filters.minimumScore || 0)},now);
      if (match.visible) matching.push({job,match});
    }
    if (data.length <= 250) break;
    if (first === 2250) throw new Error("Narrow the filters to search this verified inventory.");
  }
  rankVacancies(matching, filters.sort || settings.sort);
  const query = {...filters};
  delete query.cursor;
  delete query.page;
  const version = createHash("sha256").update(JSON.stringify([
    profile.id, config.revision, query, matching.map(({job,match}) => [job.id,match.score]),
  ])).digest("base64url");
  if (cursor) {
    const [previous, lastId] = cursor.split(".");
    const position = matching.findIndex(item => item.job.id === lastId);
    if (previous !== version || position < 0) return { ...result, outdated:true };
    offset = position+1;
  }
  const jobs = matching.slice(offset,offset+20);
  return { ...result, jobs, total:matching.length,
    nextCursor:offset+20<matching.length ? `${version}.${jobs.at(-1).job.id}` : null,
    elapsedMs:Math.round(performance.now()-start) };
}
