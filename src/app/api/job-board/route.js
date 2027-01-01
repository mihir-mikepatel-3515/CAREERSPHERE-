import { publicListingUrl } from "@/lib/jobs/external-links.mjs";
import { stripHtml } from "@/lib/sanitizeText";
import { getRequestSessionUser } from "@/lib/server/authStore";
import {
  computeJobMatch,
  hasMeaningfulProfile,
  RECOMMENDED_THRESHOLD,
  sortJobs,
} from "@/lib/jobs/match-score.mjs";
import { recommendJobs } from "@/lib/jobs/intelligence-server";
import { parseJobQuery } from "@/lib/jobs/intelligence.mjs";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jobSearchQuerySchema } from "@/lib/jobs/search-core.mjs";
import { ALL_KNOWN_LOCATIONS, haversineKm } from "@/lib/jobs/gujarat-locations.mjs";

const knownCities = Object.fromEntries(ALL_KNOWN_LOCATIONS.map(({city,state,district,lat,lon})=>
  [city.toLowerCase(),{state,district,lat,lon,distance:null}]));

function mapJob(row) {
  const location = row.location_text || [row.city, row.state, row.country].filter(Boolean).join(", ") || "Location not specified";
  const salary = row.salary_min || row.salary_max
    ? `${row.currency || ""} ${row.salary_min ?? ""}${row.salary_max ? ` – ${row.salary_max}` : ""}`.trim()
    : "";
  return {
    id: row.id,
    _id: row.id,
    title: row.title,
    company: row.company,
    companyLogo: row.company_logo || "",
    location,
    city: row.city || "",
    state: row.state || "",
    country: row.country || "",
    remote: Boolean(row.remote),
    workMode: row.mode,
    sector: row.sector,
    isGovernment: row.sector === "government",
    experienceLevel: row.experience,
    distanceKm: row.km == null ? null : Math.round(row.km * 10) / 10,
    distanceApproximate: row.km != null,
    jobType: row.job_type,
    employmentType: row.job_type,
    category: row.category || "Other",
    skills: Array.isArray(row.skills) ? row.skills : [],
    recruitment: row.recruitment,
    description: stripHtml(row.listing_details || row.snippet, { preserveParagraphs: true }).replace(/<[a-z/][^>]*$/i, "").trim(),
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    currency: row.currency || "",
    salary,
    postedAt: row.posted_at,
    source: row.source,
    sourceName: row.source_name,
    sourceUrl: row.source_url || "",
    applyUrl: row.source_url || "",
    status: row.status,
    expiresAt: row.expires_at || null,
    featured: Boolean(row.featured),
    isLive: row.source !== "careersphere",
  };
}

function isValidActiveJob(job) {
  if (!job || job.status !== "active" || job.source === "careersphere-sample") return false;
  if (job.expiresAt && new Date(job.expiresAt).getTime() <= Date.now()) return false;
  if (!job.title || !job.company) return false;
  if (!/^https?:\/\//i.test(job.applyUrl || job.sourceUrl || "")) return false;
  return true;
}

// Keep coordinates and recommendation terms out of query strings and access logs.
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body!=="object" || Array.isArray(body) ||
      Object.values(body).some(value=>!["string","number","boolean"].includes(typeof value))) {
    return Response.json({success:false,message:"Invalid job search filters."},{status:400});
  }
  return search(request,new URLSearchParams(body));
}

export async function GET(request) {
  return search(request,new URL(request.url).searchParams);
}

async function search(request,params) {
  await connection();
  const authStart = performance.now();
  const sessionUser = await getRequestSessionUser(request).catch(() => null);
  const authMs = Math.round(performance.now()-authStart);
  const rateStart = performance.now();
  const rateLimited = await enforceRateLimit(request, "public-job-search", { userId: sessionUser?.id, limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const rateMs = Math.round(performance.now()-rateStart);

  if (!params.has("q") && params.has("keyword")) params.set("q",params.get("keyword"));
  if (/^(remote|work from home|wfh)$/i.test(params.get("location")?.trim() || "")) {
    params.set("remote","true");
    params.delete("location");
  }
  const strict = params.get("mode") === "verified" || params.get("recommended") === "1" || params.get("sort") === "recommended";
  if (strict && !sessionUser?.id) return Response.json({ success:false, message:"Sign in for profile recommendations." },{status:401});
  if (strict && [...params.keys()].some(key=>params.getAll(key).length!==1 ||
      (!Object.hasOwn(jobSearchQuerySchema.shape,key) && !["mode","recommended","keyword"].includes(key)))) {
    return Response.json({success:false,message:"Unknown or repeated job search filter."},{status:400});
  }
  const natural = strict ? parseJobQuery(params.get("q")) : null;
  if (natural) {
    params.delete("q");
    for (const [key,value] of Object.entries(natural)) {
      if (params.has(key) && params.get(key).toLowerCase() !== String(value).toLowerCase()) {
        return Response.json({ success:false, message:"The search text conflicts with a selected filter." },{status:400});
      }
      params.set(key,String(value));
    }
  }
  const requestedSort = params.has("sort");
  const parsed = jobSearchQuerySchema.safeParse(Object.fromEntries(params));
  if (!parsed.success) {
    return Response.json({ success: false, message: "Invalid job search filters." }, { status: 400 });
  }

  const filters = parsed.data;
  if (strict && /^[1-9][0-9]{5}$/.test(filters.location || "") && !filters.postalCode) {
    filters.postalCode = filters.location;
    delete filters.location;
  }
  if (strict && filters.postalRadius && (!/^[1-9][0-9]{5}$/.test(filters.postalCode || "") ||
      (filters.country && !/^(india|in)$/i.test(filters.country)))) {
    return Response.json({success:false,message:"Choose a six-digit Indian PIN to use the postal radius."},{status:400});
  }
  if (strict && (filters.salaryMin > filters.salaryMax || filters.experienceMin > filters.experienceMax)) {
    return Response.json({success:false,message:"A minimum filter value exceeds its maximum."},{status:400});
  }
  const offset = !strict && filters.cursor ? Number(filters.cursor) : (filters.page - 1) * 20;
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 200000) {
    return Response.json({ success: false, message: "Invalid job pagination cursor." }, { status: 400 });
  }
  if (!getSupabasePublicConfig()) {
    return Response.json({
      success: false,
      code: "SUPABASE_SETUP_REQUIRED",
      message: "Job search is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY), then apply the Supabase migrations.",
    }, { status: 503 });
  }

  try {
    if(!strict && params.has("listingUrl")){
      const supabase = await createClient();
      const listing=publicListingUrl(params.get("listingUrl"));
      if(!listing)return Response.json({success:false},{status:400});
      // Exact database lookup only. Never send a request to a user-supplied host.
      const {data,error}=await supabase.from("jobs").select("*").eq("source_url",listing).eq("status","active").limit(1);
      if(error)throw error;
      return Response.json({success:true,jobs:data.map(mapJob).filter(isValidActiveJob)});
    }
    const nearby = filters.region === "near-me";
    if (nearby && !(strict && filters.postalRadius) && !(Number.isFinite(filters.userLat) && Number.isFinite(filters.userLon))) {
      return Response.json({success:false,message:"Choose Use My Location to search nearby."},{status:400});
    }
    if (nearby) delete filters.location;
    if (filters.region === "remote") filters.workMode="remote";
    const cities = nearby ? Object.fromEntries(Object.entries(knownCities).map(([key,city])=>[key,{
      ...city,distance:haversineKm(filters.userLat,filters.userLon,city.lat,city.lon,true),
    }])) : knownCities;
    if (strict) {
      const result = await recommendJobs({ userId:sessionUser.id,
        filters:{...filters, sort:requestedSort ? filters.sort : undefined}, cities, signal:request.signal, cursor:filters.cursor, offset });
      if (result.filterUnavailable) return Response.json({success:false,message:"This search uses a filter that is unavailable in the current configuration."},
        {status:400,headers:{"Cache-Control":"private, no-store"}});
      if (result.postalUnavailable) return Response.json({success:false,message:"Coordinates are unavailable for that Indian PIN."},
        {status:400,headers:{"Cache-Control":"private, no-store"}});
      if (result.outdated) return Response.json({ success:false, message:"Results changed. Refresh to restart this search." },
        { status:409, headers:{"Cache-Control":"private, no-store"} });
      const {timings,...recommendations} = result;
      const serializationStart = performance.now();
      const body = JSON.stringify({ success:true, mode:"verified", ...recommendations, jobs:result.jobs.map(({job,match}) => ({
        ...mapJob(job), postedAt:job.original_posted_at, expiresAt:job.display_deadline ?? null,
        ...(job.recruitment ? {recruitment:{...job.recruitment,apply:job.apply_url || job.source_url}} : {}),
        ...(job.translation ? { title:job.translation.title, description:job.translation.description,
          translation:{ language:job.translation.language, originalTitle:job.translation.originalTitle, originalDescription:job.translation.originalDescription } } : {}), applyUrl:job.apply_url || job.source_url,
        verificationStatus:job.verification_status, lastVerifiedAt:job.last_verified_at,
        visaSponsorship:job.requirements?.visaSponsorship || null,
        verifiedWorkAuthorization:job.requirements?.workAuthorization || [],
        verifiedIndustry:job.requirements?.industry || null,
        employerId:job.employer_id || null,
        matchDetails:match, match:match.score, matchScore:match.score,
      })) });
      const serverTiming = Object.entries({auth:authMs,rate:rateMs,matching:result.elapsedMs ?? 0,...timings,
        serialization:Math.round(performance.now()-serializationStart)}).map(([name,ms]) => `${name};dur=${ms}`).join(", ");
      return new Response(body,{headers:{"Content-Type":"application/json","Cache-Control":"private, no-store","Server-Timing":serverTiming}});

    }
    const supabase = await createClient();
    // One retry budget for the entire read, including ranking and inventory probes.
    let retried = false;
    async function discover(args) {
      const read = () => supabase.rpc("discover_jobs", args).abortSignal(request.signal);
      const result = await read();
      if (retried || request.signal.aborted || result.error?.code !== "57014" ||
          !/statement timeout/i.test(result.error.message)) return result;
      retried = true;
      await new Promise(resolve => setTimeout(resolve, 300));
      return request.signal.aborted ? result : read();
    }
    let masterProfile = null;
    if (sessionUser?.id && (["recommended","relevance","best-match"].includes(filters.sort)||params.has("recommended"))) {
      const { data: profileRows } = await supabase
        .from("user_data")
        .select("data")
        .eq("user_id", sessionUser.id)
        .eq("data_key", `careersphere-profile-${sessionUser.id}`)
        .limit(1);
      masterProfile = profileRows?.[0]?.data || null;
    }

    const salaryOrder = ["salary-desc", "salary-asc", "salary"].includes(filters.sort);
    const useServerPoolRanking = !salaryOrder && (
      ["best-match", "recommended"].includes(filters.sort) ||
      (filters.sort === "relevance" && (Boolean(filters.q) || hasMeaningfulProfile(masterProfile))) ||
      Boolean(params.get("recommended"))
    );

    const rpcFilters = {
      ...filters,
      sort: filters.sort === "best-match"
        ? "relevance"
        : filters.sort,
    };

    let jobs = [];
    let nextCursor = null;
    let partialCoverage = false;


    if (useServerPoolRanking) {
      const poolRows = [];
      const maxPool = 100;
      const windowStart = Math.floor(offset / maxPool) * maxPool;
      const withinWindow = offset - windowStart;
      // Older local RPC versions return 20 + 1. Keep paging until this window is full.
      while (poolRows.length < maxPool) {
        const { data: chunk, error: chunkErr } = await discover({
          f: { ...rpcFilters, rankingWindow: true },
          cities,
          start_at: windowStart + poolRows.length,
        });
        if (chunkErr) throw chunkErr;
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        const capacity = chunk.length > 21 ? maxPool : 20;
        poolRows.push(...chunk.slice(0, capacity));
        if (chunk.length <= capacity) break;
        if (poolRows.length >= maxPool) partialCoverage = true;
      }

      const seen = new Set();
      const deduped = [];
      for (const row of poolRows) {
        const mapped = mapJob(row);
        if (!isValidActiveJob(mapped)) continue;
        const dedupeKey = `${mapped.title}|${mapped.company}|${mapped.city}|${mapped.state}`.toLowerCase().trim();
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        const match = masterProfile ? computeJobMatch(mapped, masterProfile) : null;
        deduped.push({ ...mapped, match });
      }

      let candidatePool = sortJobs(deduped, filters.sort, {
        query: filters.q || "",
        profile: masterProfile,
      });

      if (filters.sort === "recommended" || params.get("recommended") === "1") {
        const strongPool = candidatePool.filter(
          (j) => (j.match?.matchScore ?? 0) >= RECOMMENDED_THRESHOLD
        );
        candidatePool = strongPool;
      }

      jobs = candidatePool.slice(withinWindow, withinWindow + 20);
      const next = candidatePool.length > withinWindow + 20
        ? offset + 20
        : partialCoverage ? windowStart + maxPool : null;
      nextCursor = next !== null && next <= 200000 ? String(next) : null;
    } else {
      const { data, error } = await discover({
        f: rpcFilters,
        cities,
        start_at: offset,
      });
      if (error) throw error;
      jobs = data.slice(0, 20).map((row) => {
        const mapped = mapJob(row);
        return masterProfile ? { ...mapped, match: computeJobMatch(mapped, masterProfile) } : mapped;
      }).filter(isValidActiveJob);
      nextCursor = data.length > 20 ? String(offset + 20) : null;
    }

    let inventoryStatus = null;
    if (!jobs.length && !offset) {
      const check = async (region) => {
        const result = await discover({ f: { region }, cities, start_at: 0 });
        if (result.error) throw result.error;
        return result.data.length > 0;
      };
      inventoryStatus = { available: await check("worldwide"), gujarat: await check("gujarat") };
    }
    return Response.json(
      {
        success: true,
        jobs,
        page: filters.page,
        pageSize: 20,
        nextCursor,
        hasMore: Boolean(nextCursor),
        partialCoverage,

        inventoryStatus,
        mode: "supabase",
      },
      {
        headers: {
          "Cache-Control":
            sessionUser || request.method === "POST" || nearby || filters.skills
              ? "private, no-store"
              : "public, max-age=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    if (request.signal.aborted && (!error?.code || error?.name === "AbortError")) {
      return new Response(null, { status: 499 });
    }
    console.error("Job board query failed", /^[A-Z0-9]{5}$/.test(error?.code) ? error.code : "unavailable");
    return Response.json({
      success: false,
      message: "Job search is temporarily unavailable. Please retry.",
    }, { status: 503 });
  }
}
