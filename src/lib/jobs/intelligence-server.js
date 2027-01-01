import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaults, settingsSchema, preferencesSchema, assessVacancy, rankVacancies, verificationPriority, matchesStrictFilters, normalized } from "./intelligence.mjs";
import { embeddingVersion, queryEmbedding } from "./job-embeddings";
import { recommendationExpiry, recommendationQueryKey } from "./recommendation-cache.mjs";
import { equivalentSearches, uniqueRankedVacancies } from "./advanced-search.mjs";
import { haversineKm, findLocationMatch } from "./gujarat-locations.mjs";

export async function getMatchingSettings() {
  const { data, error } = await createSupabaseAdminClient().from("job_matching_settings")
    .select("settings,revision,updated_at").eq("singleton",true).maybeSingle();
  if (error) throw error;
  return parseMatchingConfig(data);
}

function parseMatchingConfig(data) {
  return { settings: settingsSchema.parse(data?.settings || defaults), revision: data?.revision || 0, updatedAt: data?.updated_at || null };
}

export async function selectedCareerProfile(db) {
  const {data,error} = await db.rpc("job_candidate_profile");
  if (error) throw error;
  return data ? {...data,preferences:preferencesSchema.parse(data.preferences)} : null;
}

export async function resolveProfileLocation(db, location) {
  if (/^[1-9][0-9]{5}$/.test(location || "")) {
    const {data,error} = await db.from("job_india_postal_codes").select("lat,lon").eq("postal_code",location).maybeSingle();
    if (error) throw error;
    return data?.lat!=null && data.lon!=null ? data : null;
  }
  const point = findLocationMatch(normalized(location));
  return point?.city ? point : null;
}

export function scoreVacancy(job, profile, settings, now = new Date()) {
  const prefs = profile.preferences;
  if (prefs.distance && !job.remote && job.profile_km == null) {
    const target = findLocationMatch(normalized(prefs.locations[0]));
    job.profile_km = target?.city && job.workplace_lat!=null && job.workplace_lon!=null
      ? haversineKm(target.lat,target.lon,job.workplace_lat,job.workplace_lon,true) : null;
  }
  if (job.km == null) job.km = job.profile_km ?? null;
  return assessVacancy(job,profile.data || {},prefs,settings,now);
}

export async function recommendJobs({ userId, filters, cities, signal, cursor, offset }) {
  const start = performance.now();
  const timings = {};
  async function timed(name,promise) {
    const started = performance.now();
    try { return await promise; }
    finally { timings[name] = Math.round(performance.now()-started); }
  }
  const admin = createSupabaseAdminClient();
  // Rolling date filters can change results even when no database row changes.
  const queryKey = !filters.days && !filters.deadlineDays ? recommendationQueryKey(filters,embeddingVersion) : null;
  const {data:context,error} = await timed("context",admin.rpc("job_search_context",{
    p_user_id:userId,p_postal_code:filters.postalRadius ? filters.postalCode : null,p_query_key:queryKey,
  }).abortSignal(signal));
  if (error) throw error;
  const {profile:rawProfile,postal,cached,cacheKey} = context;
  const profile = rawProfile ? {...rawProfile,preferences:preferencesSchema.parse(rawProfile.preferences)} : null;
  const config = parseMatchingConfig(context.config);
  const { settings } = config;
  const result = { jobs:[], total:0, nextCursor:null, profileId:profile?.id || null, refreshSeconds:settings.refreshSeconds, searchOptions:settings.search };
  if ((!settings.search.sponsorshipFilters && (filters.visaSponsorship || filters.workAuthorization)) ||
      (filters.category && settings.search.categories.length && !settings.search.categories.some(category=>normalized(category)===normalized(filters.category)))) {
    return {filterUnavailable:true};
  }
  if (!profile || !settings.enabled) return { ...result, disabled:!settings.enabled, reason:"profile-or-settings" };
  if (filters.postalRadius) {
    if (postal?.lat==null || postal.lon==null) return {postalUnavailable:true};
    filters = {...filters,userLat:postal.lat,userLon:postal.lon,radiusKm:filters.postalRadius,country:filters.country || "India"};
    delete filters.postalCode;
  }
  const fetchAt = new Date();
  const {matching, timings:searchTimings} = cached?.result ?
    {matching:cached.result,timings:{cacheHit:0}} :
    await collectMatchingVacancies(admin,profile,settings,filters,cities,signal);
  if (cached?.revision && !cached.result && matching.length<=100 && !signal?.aborted) {
    const expires = recommendationExpiry(matching,settings.maximumAge,fetchAt);
    if (expires>Date.now()) {
      await timed("cacheWrite",admin.rpc("write_job_recommendation_cache",{
        p_profile:profile.id,p_key:cacheKey,p_revision:cached.revision,p_expiry:new Date(expires).toISOString(),p_result:matching,
      }));
    }
  }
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
  const verifiedFilters = { ...filters, maximumAge:settings.maximumAge, crossVerification:settings.crossVerification };
  if (filters.postalRadius) {
    cities = Object.fromEntries(Object.entries(cities).map(([key,city])=>[key,{...city,
      distance:haversineKm(filters.userLat,filters.userLon,city.lat,city.lon,true),
    }]));
  }
  if (verifiedFilters.city) verifiedFilters.city = normalized(verifiedFilters.city);
  if (verifiedFilters.location) verifiedFilters.location = normalized(verifiedFilters.location);
  const search = settings.search || defaults.search;
  if (filters.q) {
    verifiedFilters.alternateKeywords = equivalentSearches(filters.q,search.equivalentTitles);
    verifiedFilters.typoTolerance = search.typoTolerance;
  }
  if (filters.title) verifiedFilters.alternateTitles = equivalentSearches(filters.title,search.equivalentTitles);
  if (profile.preferences.distance || filters.preferredRadius || (filters.sort || settings.sort)==="nearest") {
    const personal = profile.data?.personalInfo || {};
    const origin = profile.preferences.locations[0] || personal.postalCode || personal.city || personal.location;
    const point = await resolveProfileLocation(admin,origin);
    if (point) {
      verifiedFilters.profileLat = point.lat;
      verifiedFilters.profileLon = point.lon;
    }
  }
  const now = new Date();
  const matching = [];
  const embeddingStart = performance.now();
  const vector = await queryEmbedding(filters.q,signal);
  const embedding = Math.round(performance.now()-embeddingStart);
  const queryStarted = performance.now();
  // Rank eligible variants before collapsing mirrors so a failed record cannot hide an eligible vacancy.
  const request = admin.rpc("discover_hybrid_jobs",{
    f:verifiedFilters,cities,query_vector:vector,embedding_model:embeddingVersion,start_at:-1,
  });
  if (signal) request.abortSignal(signal);
  const {data,error} = await request;
  if (error) throw error;
  const databaseMs = performance.now()-queryStarted;
  const scoringStarted = performance.now();
  const scoringSettings = {...settings,minimumScore:Math.max(settings.minimumScore,filters.minimumScore || 0)};
  for (const job of data) {
    if (!matchesStrictFilters(job,filters)) continue;
    const match = scoreVacancy(job,profile,scoringSettings,now);
    if (match.visible) matching.push({job,match});
  }
  const scoringMs = performance.now()-scoringStarted;
  const rankingStarted = performance.now();
  rankVacancies(matching, filters.sort || settings.sort);
  const ranked = uniqueRankedVacancies(matching,verificationPriority);
  return {matching:ranked,timings:{embedding,database:Math.round(databaseMs),scoring:Math.round(scoringMs),
    ranking:Math.round(performance.now()-rankingStarted)}};
}
