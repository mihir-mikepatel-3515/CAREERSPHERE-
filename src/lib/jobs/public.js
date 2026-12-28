import { stripHtml } from "@/lib/sanitizeText";
import { connection } from "next/server";
import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";

export function normalizePublicJob(row) {
  if (!row) return null;
  const location = row.location_text || [row.city, row.state, row.country].filter(Boolean).join(", ") || "Location not specified";
  return {
    ...row,
    id: row.id,
    _id: row.id,
    companyLogo: row.company_logo || "",
    location,
    jobType: row.job_type,
    employmentType: row.job_type,
    workMode: row.remote ? "Remote" : "On-site",
    salary: row.salary_min || row.salary_max
      ? `${row.currency || ""} ${row.salary_min ?? ""}${row.salary_max ? ` – ${row.salary_max}` : ""}`.trim()
      : "Salary not specified",
    description: stripHtml(row.listing_details || row.snippet, { preserveParagraphs: true }).replace(/<[a-z/][^>]*$/i, "").trim(),
    posted: row.posted_at ? new Date(row.posted_at).toLocaleDateString() : "Recently posted",
    sourceName: row.source_name,
    sourceUrl: row.source_url || "",
    applyUrl: row.source_url || "",
    isLive: row.source !== "careersphere",
    responsibilities: [],
    requirements: [],
  };
}

export async function findPublicJobAndSimilar(jobId) {
  await connection();
  if (!getSupabasePublicConfig()) {
    return { job: null, similarJobs: [] };
  }
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("jobs").select("*").eq("id", jobId).eq("status", "active").or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).maybeSingle();
  if (error || !row) return { job: null, similarJobs: [] };
  const { data: similarRows } = row.category
    ? await supabase.from("jobs").select("*").eq("status", "active").or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).eq("category", row.category).neq("id", row.id).order("posted_at", { ascending: false }).limit(4)
    : { data: [] };
  return {
    job: normalizePublicJob(row),
    similarJobs: (similarRows || []).map(normalizePublicJob),
  };
}
