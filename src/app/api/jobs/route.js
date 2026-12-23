import { Buffer } from "node:buffer";
import { extractJobSectionsFromDescription, stripHtml } from "@/lib/sanitizeText";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const INDIA_FEEDS = [
  { key: "jobsforce", name: "JobsForce India", base: "https://jobsforceindia.com" },
  { key: "workerstown", name: "Workers Town", base: "https://workerstown.com" },
  { key: "youth4work", name: "Youth4work", base: "https://mcp.youth4work.com" },
];
const JOBICY_BASE = "https://jobicy.com/api/jobs";
const MAX_QUERY_LENGTH = 120;

function makeId(source, providerId) {
  return `LIVE-${Buffer.from(JSON.stringify({ source, id: String(providerId) })).toString("base64url")}`;
}

function normalizeIndiaJob(raw, source) {
  const id = raw?.id;
  if (id == null || !raw.title || !/^https?:\/\//i.test(raw.url || "") || raw.expired ||
      Date.parse(raw.expires_at || raw.application_deadline) <= Date.now()) return null;
  const location = raw.location || {};
  const city = raw.city || location.city || "";
  const state = location.state || raw.state || "";
  const country = location.country || raw.country || "India";
  const hiring = raw.hiring || {};
  const company = hiring.type === "agency"
    ? hiring.display || `${source} (recruiting for a confidential client)`
    : raw.company || raw.employer || hiring.name || "Company not listed";
  const salaryInfo = raw.salary || {};
  const parsedSections = extractJobSectionsFromDescription(
    raw.summary || raw.description || "",
    raw.responsibilities,
    raw.qualifications || raw.requirements
  );

  return {
    id: makeId(source, id),
    providerJobId: String(id),
    provider: source,
    title: stripHtml(raw.title || "Job opportunity", { preserveParagraphs: false }),
    company: stripHtml(company, { preserveParagraphs: false }),
    location: [city, state, country].filter(Boolean).join(", ") || "Location not specified",
    city,
    state,
    country,
    category: raw.category || "Other",
    employmentType: raw.job_type || raw.type || "Not specified",
    workMode: raw.work_mode === "remote" || location.remote ? "Remote"
      : raw.work_mode === "hybrid" ? "Hybrid" : "On-site",
    experience: raw.experience?.label || raw.experienceYears || "Not specified",
    salary: salaryInfo.label || (salaryInfo.min || salaryInfo.max
      ? `${salaryInfo.currency === "INR" ? "₹" : ""}${salaryInfo.min || ""}${salaryInfo.max ? `–${salaryInfo.max}` : ""} ${salaryInfo.period || ""}`.trim()
      : raw.salaryLakhsPerYear ? `₹${raw.salaryLakhsPerYear} LPA` : "Salary not specified"),
    salaryMin: Number(salaryInfo.min) || 0,
    salaryMax: Number(salaryInfo.max) || 0,
    skills: Array.isArray(raw.skills) ? raw.skills.map((item) => stripHtml(item, { preserveParagraphs: false })).filter(Boolean) : typeof raw.skills === "string" ? raw.skills.split(",").map((item) => stripHtml(item, { preserveParagraphs: false })).filter(Boolean) : [],
    description: parsedSections.description || "Open the job listing for complete details.",
    responsibilities: parsedSections.responsibilities,
    requirements: parsedSections.requirements,
    posted: raw.posted_date || raw.posted || "Recently posted",
    source,
    sourceUrl: raw.url || "",
    applyUrl: raw.apply_url || raw.url || "",
    isDemo: false,
    isLive: true,
  };
}

function normalizeJobicyJob(raw) {
  if (!raw?.id) return null;
  const categories = Array.isArray(raw.jobIndustry) ? raw.jobIndustry : [];
  const types = Array.isArray(raw.jobType) ? raw.jobType : [];
  const geo = stripHtml(raw.jobGeo || "Check location restrictions", { preserveParagraphs: false });
  const parsedJobicy = extractJobSectionsFromDescription(raw.jobDescription || raw.jobExcerpt || "");
  return {
    id: makeId("Jobicy", raw.id),
    providerJobId: String(raw.id),
    provider: "Jobicy",
    title: stripHtml(raw.jobTitle || "Remote job opportunity", { preserveParagraphs: false }),
    company: stripHtml(raw.companyName || "Company not listed", { preserveParagraphs: false }),
    location: `${geo} · Remote`,
    city: "",
    state: "",
    country: geo,
    category: categories[0] || "Other",
    employmentType: types.join(", ") || "Not specified",
    workMode: "Remote",
    experience: raw.jobLevel || "Not specified",
    salary: raw.salaryMin || raw.salaryMax
      ? `${raw.salaryCurrency || ""} ${raw.salaryMin || ""}${raw.salaryMax ? `–${raw.salaryMax}` : ""} ${raw.salaryPeriod || ""}`.trim()
      : "Salary not specified",
    salaryMin: Number(raw.salaryMin) || 0,
    salaryMax: Number(raw.salaryMax) || 0,
    skills: [],
    description: parsedJobicy.description || "Open the job details to view full responsibilities and requirements.",
    responsibilities: parsedJobicy.responsibilities,
    requirements: parsedJobicy.requirements,
    posted: raw.pubDate || "Recently posted",
    source: "Jobicy",
    sourceUrl: raw.url || "",
    applyUrl: raw.url || "",
    isDemo: false,
    isLive: true,
  };
}

function getLocationFilters(location) {
  const value = location.trim();
  if (!value || /^india$/i.test(value)) return {};
  const [first, second] = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (!second && /^(gujarat|maharashtra|rajasthan|delhi|karnataka|tamil nadu|kerala|punjab|west bengal)$/i.test(first)) {
    return { state: first };
  }
  return { city: first, ...(second ? { state: second } : {}) };
}

async function getJson(url, options = {}) {
  const response = await fetch(url, { ...(options.method ? { cache: "no-store" } : { next: { revalidate: 300 } }), signal: AbortSignal.timeout(18000), ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error(body.error || `Provider returned ${response.status}`);
  return body;
}

function decodeCursor(value) {
  if (!value) return {};
  if (value.length > 4000) throw new Error("Invalid pagination cursor.");
  try { return JSON.parse(Buffer.from(value, "base64url").toString("utf8")); }
  catch { throw new Error("Invalid pagination cursor."); }
}

export async function GET(request) {
  const rateLimited = await enforceRateLimit(request, "public-jobs-live", { limit: 60, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().slice(0, MAX_QUERY_LENGTH);
  const location = (searchParams.get("location") || "").trim().slice(0, 100);
  const worldwide = (searchParams.get("country") || "in").toLowerCase() === "worldwide";

  let cursor;
  try { cursor = decodeCursor(searchParams.get("cursor") || ""); }
  catch (error) { return Response.json({ error: error.message }, { status: 400 }); }

  try {
    if (worldwide) {
      const url = new URL(JOBICY_BASE);
      url.searchParams.set("count", "20");
      if (query.length >= 2) url.searchParams.set("tag", query);
      if (cursor.jobicy) url.searchParams.set("cursor", cursor.jobicy);
      const body = await getJson(url);
      return Response.json({
        jobs: (body.jobs || []).map(normalizeJobicyJob).filter(Boolean),
        cursor: body.nextCursor ? Buffer.from(JSON.stringify({ jobicy: body.nextCursor })).toString("base64url") : null,
        country: "worldwide",
        marketsSearched: ["remote / worldwide"],
        partial: false,
        sources: ["Jobicy"],
        notice: "Jobicy public feed includes remote listings from the last 7 days. Apply links open the Jobicy listing.",
      });
    }

    const locationFilters = getLocationFilters(location);
    const activeFeeds = INDIA_FEEDS.filter(feed => !Object.keys(cursor).length || cursor[feed.key]);
    const results = await Promise.allSettled(activeFeeds.map(async (feed) => {
      let body;
      let nextPage = null;
      if (feed.key === "youth4work") {
        const response = await getJson(`${feed.base}/api/v1/public/tools/search_jobs`, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            query,
            city: locationFilters.city,
            page: Number(cursor[feed.key]) || 1,
          }),
        });
        body = response;
        nextPage = response.hasMore ? (Number(cursor[feed.key]) || 1) + 1 : null;
      } else {
        const url = new URL(`${feed.base}/api/public/v1/jobs`);
        url.searchParams.set("per_page", "20");
        url.searchParams.set("page", String(Number(cursor[feed.key]) || 1));
        if (query) url.searchParams.set("q", query);
        if (locationFilters.city) url.searchParams.set("city", locationFilters.city);
        if (locationFilters.state) url.searchParams.set("state", locationFilters.state);
        body = await getJson(url);
        nextPage = body.next_page || null;
      }
      const rows = Array.isArray(body.results) ? body.results : [];
      return {
        source: feed.name,
        jobs: rows.map((raw) => normalizeIndiaJob(raw, feed.name)).filter(Boolean),
        nextPage,
      };
    }));

    const successful = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
    if (!successful.length) {
      return Response.json({ error: "The India job feeds are temporarily unavailable. Please retry shortly." }, { status: 502 });
    }
    const nextCursor = {};
    for (const result of successful) {
      const key = INDIA_FEEDS.find((feed) => feed.name === result.source)?.key;
      if (key && result.nextPage) nextCursor[key] = result.nextPage;
    }
    const jobs = new Map();
    successful.forEach((result) => result.jobs.forEach((job) => jobs.set(job.sourceUrl.split("?")[0] + "|" + job.title.toLowerCase(), job)));
    return Response.json({
      jobs: [...jobs.values()],
      cursor: Object.keys(nextCursor).length ? Buffer.from(JSON.stringify(nextCursor)).toString("base64url") : null,
      country: "in",
      marketsSearched: [location || "India"],
      partial: successful.length < activeFeeds.length,
      sources: successful.map((result) => result.source),
      notice: "Live India listings from JobsForce India, Workers Town, and Youth4work. Apply links open the original source.",
    });
  } catch {
    return Response.json({ error: "Could not reach the live job feeds. Please try again." }, { status: 502 });
  }
}
