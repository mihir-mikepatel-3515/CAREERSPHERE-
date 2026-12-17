import { createClient } from "@supabase/supabase-js";
import { jobsData } from "./sample-jobs-data.mjs";

if (process.env.SEED_SAMPLE_JOBS !== "true") {
  throw new Error("Set SEED_SAMPLE_JOBS=true to explicitly seed the sample job catalog.");
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Supabase URL and a server-only service role key are required.");

function normalized(value) {
  return String(value || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function jobType(value) {
  const type = String(value || "").toLowerCase();
  if (type.includes("intern")) return "internship";
  if (type.includes("part")) return "part-time";
  if (type.includes("contract")) return "contract";
  if (type.includes("freelance")) return "freelance";
  return "full-time";
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const now = Date.now();
const rows = jobsData.map((job, index) => {
  const location = String(job.location || "").trim();
  const parts = location.split(",").map((part) => part.trim()).filter(Boolean);
  return {
    source: "careersphere-sample",
    source_name: "CareerSphere Sample",
    external_id: String(job.id),
    title: job.title,
    company: job.company,
    city: job.city || parts[0] || null,
    state: job.state || (parts.length > 2 ? parts[1] : null),
    country: job.country || parts.at(-1) || null,
    location_text: location || null,
    remote: /remote/i.test(String(job.workMode || "")),
    job_type: jobType(job.employmentType),
    category: job.category || "Other",
    skills: Array.isArray(job.skills) ? job.skills : [],
    snippet: String(job.description || "").slice(0, 600),
    salary_min: Number(job.salaryMin || (job.salaryLakhsPerYear ? job.salaryLakhsPerYear * 100000 : 0)) || null,
    salary_max: Number(job.salaryMax || (job.salaryLakhsPerYear ? job.salaryLakhsPerYear * 100000 : 0)) || null,
    currency: /India/i.test(location) ? "INR" : null,
    posted_at: new Date(now - index * 86400000).toISOString(),
    source_url: job.sourceUrl || null,
    dedupe_key: [normalized(job.title), normalized(job.company), normalized(location)].filter(Boolean).join("|"),
    status: "active",
  };
});

for (let offset = 0; offset < rows.length; offset += 500) {
  const { error } = await supabase.from("jobs").upsert(rows.slice(offset, offset + 500), {
    onConflict: "source,external_id",
  });
  if (error) throw error;
}

console.log(`Seeded ${rows.length} sample jobs.`);
