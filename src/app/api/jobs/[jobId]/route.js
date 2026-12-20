import { Buffer } from "node:buffer";
import { extractJobSectionsFromDescription, stripHtml } from "@/lib/sanitizeText";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { findPublicJobAndSimilar } from "@/lib/jobs/public";

async function fetchJson(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(18000), ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error("Job source unavailable");
  return body;
}

function normalize(source, raw, id) {
  if (!raw) return null;
  if (source === "Jobicy") {
    const job = raw.jobs?.[0] || raw;
    if (!job.id) return null;
    return {
      id, providerJobId: String(job.id), title: stripHtml(job.jobTitle || "Remote job opportunity", { preserveParagraphs: false }),
      company: stripHtml(job.companyName || "Company not listed", { preserveParagraphs: false }), location: `${stripHtml(job.jobGeo || "Check location restrictions", { preserveParagraphs: false })} · Remote`,
      city: "", state: "", country: job.jobGeo || "Check location restrictions", category: job.jobIndustry?.[0] || "Other",
      employmentType: job.jobType?.join(", ") || "Not specified", workMode: "Remote", experience: job.jobLevel || "Not specified",
      salary: job.salaryMin || job.salaryMax ? `${job.salaryCurrency || ""} ${job.salaryMin || ""}${job.salaryMax ? `–${job.salaryMax}` : ""} ${job.salaryPeriod || ""}`.trim() : "Salary not specified",
      salaryMin: Number(job.salaryMin) || 0, salaryMax: Number(job.salaryMax) || 0, skills: [],
      description: extractJobSectionsFromDescription(job.jobDescription || job.jobExcerpt || "").description || "Open the job summary to review full details.",
      responsibilities: extractJobSectionsFromDescription(job.jobDescription || job.jobExcerpt || "").responsibilities,
      requirements: extractJobSectionsFromDescription(job.jobDescription || job.jobExcerpt || "").requirements,
      posted: job.pubDate || "Recently posted", source, sourceUrl: job.url, applyUrl: job.url, isDemo: false, isLive: true,
    };
  }

  const job = raw.job || raw.result || raw;
  const location = job.location || {};
  const hiring = job.hiring || {};
  const city = job.city || location.city || "";
  const state = job.state || location.state || "";
  const country = job.country || location.country || "India";
  const salary = job.salary || {};
  const company = hiring.type === "agency" ? hiring.display || `${source} (recruiting for a confidential client)` : job.company || job.employer || hiring.name || "Company not listed";
  const sourceUrl = job.url || job.jobUrl || "";
  const applyUrl = job.apply_url || job.applyUrl || job.url || "";
  return {
    id, providerJobId: String(job.id || ""), title: stripHtml(job.title || "Job opportunity", { preserveParagraphs: false }), company: stripHtml(company, { preserveParagraphs: false }),
    location: [city, state, country].filter(Boolean).join(", ") || "Location not specified", city, state, country,
    category: job.category || "Other", employmentType: job.job_type || job.type || "Not specified",
    workMode: job.work_mode === "remote" || location.remote ? "Remote" : job.work_mode === "hybrid" ? "Hybrid" : "On-site",
    experience: job.experience?.label || job.experienceYears || "Not specified",
    salary: salary.label || (salary.min || salary.max ? `${salary.currency === "INR" ? "₹" : ""}${salary.min || ""}${salary.max ? `–${salary.max}` : ""} ${salary.period || ""}`.trim() : job.salaryLakhsPerYear ? `₹${job.salaryLakhsPerYear} LPA` : "Salary not specified"),
    salaryMin: Number(salary.min) || 0, salaryMax: Number(salary.max) || 0,
    skills: Array.isArray(job.skills) ? job.skills : [],
    description: extractJobSectionsFromDescription(job.description || job.summary || "").description || "Open the job summary to review full details.",
    responsibilities: extractJobSectionsFromDescription(job.description || job.summary || "", job.responsibilities, job.qualifications || job.requirements).responsibilities,
    requirements: extractJobSectionsFromDescription(job.description || job.summary || "", job.responsibilities, job.qualifications || job.requirements).requirements,
    posted: job.posted_date || job.posted || "Recently posted", source, sourceUrl, applyUrl,
    isDemo: false, isLive: true,
  };
}

export async function GET(request, { params }) {
  const rateLimited = await enforceRateLimit(request, "public-job-detail", { limit: 120, windowSeconds: 60 });
  if (rateLimited) return rateLimited;
  const { jobId } = await params;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(jobId || ""))) {
    try {
      const { job } = await findPublicJobAndSimilar(jobId);
      return job
        ? Response.json({ job })
        : Response.json({ error: "This job listing is no longer available." }, { status: 404 });
    } catch {
      return Response.json({ error: "Could not load this listing from Supabase." }, { status: 503 });
    }
  }
  const encodedId = decodeURIComponent(jobId || "").replace(/^LIVE-/, "");
  let payload;
  try { payload = JSON.parse(Buffer.from(encodedId, "base64url").toString("utf8")); }
  catch { return Response.json({ error: "Invalid live job id." }, { status: 400 }); }
  const { source, id } = payload || {};
  if (!id || String(id).length > 200) return Response.json({ error: "Invalid live job id." }, { status: 400 });

  try {
    let body;
    if (source === "JobsForce India" || source === "Workers Town") {
      const host = source === "JobsForce India" ? "jobsforceindia.com" : "workerstown.com";
      body = await fetchJson(`https://${host}/api/public/v1/jobs/${encodeURIComponent(id)}`);
    } else if (source === "Youth4work") {
      body = await fetchJson("https://mcp.youth4work.com/api/v1/public/tools/get_job", {
        method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ job_id: /^\d+$/.test(String(id)) ? Number(id) : id }),
      });
    } else if (source === "Jobicy" && /^\d+$/.test(String(id))) {
      body = await fetchJson(`https://jobicy.com/api/jobs?jobId=${encodeURIComponent(id)}`);
    } else {
      return Response.json({ error: "This live job source is unsupported." }, { status: 400 });
    }
    const job = normalize(source, body, jobId);
    if (!job?.applyUrl) return Response.json({ error: "This listing no longer has an application link." }, { status: 404 });
    return Response.json({ job });
  } catch {
    return Response.json({ error: "Could not load this listing from its original job source." }, { status: 502 });
  }
}
