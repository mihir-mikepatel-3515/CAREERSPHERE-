import { stripHtml } from "@/lib/sanitizeText";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { buildSearchRpcArgs, decodeCursor, encodeCursor, jobSearchQuerySchema } from "@/lib/jobs/search-core.mjs";
import { computeJobDistanceKm, detectExperienceLevel, detectSector, detectWorkMode } from "@/lib/jobs/location-priority.mjs";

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
    jobType: row.job_type,
    employmentType: row.job_type,
    category: row.category || "Other",
    skills: Array.isArray(row.skills) ? row.skills : [],
    description: stripHtml(row.snippet, { preserveParagraphs: false }).replace(/<[a-z/][^>]*$/i, "").trim(),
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
  if (!job || job.status !== "active") return false;
  if (job.expiresAt && new Date(job.expiresAt).getTime() <= Date.now()) return false;
  if (!job.title || !job.company) return false;
  if (!/^https?:\/\//i.test(job.applyUrl || job.sourceUrl || "")) return false;
  return true;
}

export async function GET(request) {
  await connection();
  const rateLimited = await enforceRateLimit(request, "public-job-search", { limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const params = new URL(request.url).searchParams;
  if (!params.has("q") && params.has("keyword")) params.set("q",params.get("keyword"));
  if (/^(remote|work from home|wfh)$/i.test(params.get("location")?.trim() || "")) {
    params.set("remote","true");
    params.delete("location");
  }
  if (!params.has("sort")) params.set("sort","relevance");
  const parsed = jobSearchQuerySchema.safeParse(Object.fromEntries(params));
  if (!parsed.success) {
    return Response.json({ success: false, message: "Invalid job search filters." }, { status: 400 });
  }

  const filters = parsed.data;
  const cursor = decodeCursor(filters.cursor);
  if (cursor === undefined) {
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
    const supabase = await createClient();
    const rpcFilters = {
      ...filters,
      location: filters.location || filters.district || filters.state || filters.country || undefined,
      remote: filters.workMode === "remote" ? "true" : filters.workMode === "on-site" ? "false" : filters.remote,
    };
    const { data, error } = await supabase.rpc("search_jobs", buildSearchRpcArgs(rpcFilters, cursor));
    if (error) throw error;

    const userLocation = (filters.userCity || filters.userDistrict || filters.userState)
      ? { city: filters.userCity || "", district: filters.userDistrict || "", state: filters.userState || "", country: "India" }
      : null;

    let jobs = Array.isArray(data?.jobs) ? data.jobs.map(mapJob).filter(isValidActiveJob) : [];

    if (filters.workMode) {
      jobs = jobs.filter((job) => detectWorkMode(job) === filters.workMode);
    }
    if (filters.experienceLevel) {
      jobs = jobs.filter((job) => detectExperienceLevel(job) === filters.experienceLevel);
    }
    if (filters.sector) {
      jobs = jobs.filter((job) => detectSector(job) === filters.sector);
    }
    if (filters.radiusKm && userLocation) {
      jobs = jobs.filter((job) => {
        const dist = computeJobDistanceKm(job, userLocation);
        return dist !== null && dist <= filters.radiusKm;
      });
    }

    const nextCursor = encodeCursor(data?.nextCursor);
    return Response.json({
      success: true,
      jobs,
      page: filters.page,
      pageSize: 20,
      nextCursor,
      hasMore: Boolean(nextCursor),
      mode: "supabase",
    });
  } catch (error) {
    console.error("Job board query failed:", error);
    return Response.json({
      success: false,
      message: "Job listings are unavailable. Apply the Supabase job search migration and verify your Supabase configuration.",
    }, { status: 503 });
  }
}
