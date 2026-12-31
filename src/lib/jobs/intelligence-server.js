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

export async function selectedCareerProfile(db) {
  const {data,error} = await db.rpc("job_candidate_profile");
  if (error) throw error;
  return data ? {...data,preferences:preferencesSchema.parse(data.preferences)} : null;
}

export function scoreVacancy(job, profile, settings, now = new Date()) {
  const prefs = profile.preferences;
  if (prefs.distance && !job.remote) {
    const target = findLocationMatch(prefs.locations[0]);
    const distance = target && job.workplace_lat != null && job.workplace_lon != null
      ? haversineKm(target.lat, target.lon, job.workplace_lat, job.workplace_lon) : null;
    job.km = distance;
  }
  return assessVacancy(job,profile.data || {},prefs,settings,now);
}

export async function recommendJobs({ db, filters, cities, signal, cursor, offset }) {
  const start = performance.now();
  const timings = {};
  async function timed(name,promise) {
    const started = performance.now();
    try { return await promise; }
    finally { timings[name] = Math.round(performance.now()-started); }
  }
  const [profile,config] = await Promise.all([timed("profile",selectedCareerProfile(db)),timed("settings",getMatchingSettings())]);
  const { settings } = config;
  const result = { jobs:[], total:0, nextCursor:null, profileId:profile?.id || null, refreshSeconds:settings.refreshSeconds };
  if (!profile || !settings.enabled) return { ...result, disabled:!settings.enabled, reason:"profile-or-settings" };
  const {matching, timings:searchTimings} = await collectMatchingVacancies(createSupabaseAdminClient(),profile,settings,filters,cities,signal);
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
    elapsedMs:Math.round(performance.now()-start), timings:{...timings,...searchTimings} };
}

export async function collectMatchingVacancies(admin, profile, settings, filters = {}, cities = {}, signal) {
  if (!settings.enabled) return {matching:[],timings:{}};
  const verifiedFilters = { ...filters, maximumAge:settings.maximumAge };
  if (verifiedFilters.city) verifiedFilters.city = normalized(verifiedFilters.city);
  if (verifiedFilters.location) verifiedFilters.location = normalized(verifiedFilters.location);
  const now = new Date();
  const matching = [];
  const embeddingStart = performance.now();
  const vector = await queryEmbedding(filters.q,signal);
  const embedding = Math.round(performance.now()-embeddingStart);
  let databaseMs = 0;
  let scoringMs = 0;
  const args = {f:verifiedFilters,cities,query_vector:vector,embedding_model:embeddingVersion};
  for (let first = 0; ; first += 250) {
    const queryStarted = performance.now();
    const request = admin.rpc("discover_hybrid_jobs",{...args,start_at:first});
    if (signal) request.abortSignal(signal);
    const { data, error } = await request;
    databaseMs += performance.now()-queryStarted;
    if (error) throw error;
    const scoringStarted = performance.now();
    for (const job of data.slice(0,250)) {
      if (!matchesStrictFilters(job,filters)) continue;
      const match = scoreVacancy(job,profile,{...settings, minimumScore:Math.max(settings.minimumScore,filters.minimumScore || 0)},now);
      if (match.visible) matching.push({job,match});
    }
    scoringMs += performance.now()-scoringStarted;
    if (data.length <= 250) break;
    // The SQL RPC clamps its offset at 200,000.
    if (first === 200000) throw new Error("Verified inventory exceeds the search limit.");
  }
  rankVacancies(matching, filters.sort || settings.sort);
  return {matching,timings:{embedding,database:Math.round(databaseMs),scoring:Math.round(scoringMs)}};
}
