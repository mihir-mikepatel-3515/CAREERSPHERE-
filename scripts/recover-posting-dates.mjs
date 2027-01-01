import { createClient } from "@supabase/supabase-js";
import { canonicalRecruitmentUrl, extractRequirements, recruitmentUrl } from "../src/lib/jobs/verification.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (url !== "http://127.0.0.1:54321" || !key) {
  throw new Error("Refusing to run: requires isolated local Supabase (http://127.0.0.1:54321).");
}

const limitArg = process.argv.find(a => a.startsWith("--limit="));
const LIMIT = Math.min(200, Math.max(1, Number(limitArg?.split("=")[1] || 80)));

const SKILL_PATTERNS = [
  ["React", /\breact(?:\.js|js)?\b/i],
  ["Next.js", /\bnext(?:\.js|js)\b/i],
  ["TypeScript", /\btypescript\b/i],
  ["JavaScript", /\bjavascript\b/i],
  ["Node.js", /\bnode(?:\.js|js)?\b/i],
  ["Python", /\bpython\b/i],
  ["Java", /\bjava\b(?!script)/i],
  ["Go", /\bgolang\b|\bgo\s+(?:programming|services|backend|developer)/i],
  ["C++", /\bc\+\+/i],
  ["C#", /\bc#\b/i],
  ["SQL", /\bsql\b/i],
  ["PostgreSQL", /\bpostgres(?:ql)?\b/i],
  ["MySQL", /\bmysql\b/i],
  ["MongoDB", /\bmongodb\b/i],
  ["GraphQL", /\bgraphql\b/i],
  ["HTML", /\bhtml5?\b/i],
  ["CSS", /\bcss3?\b|\btailwind\b/i],
  ["AWS", /\baws\b|amazon web services/i],
  ["Azure", /\bazure\b/i],
  ["GCP", /\bgcp\b|google cloud/i],
  ["Docker", /\bdocker\b/i],
  ["Kubernetes", /\bkubernetes|k8s\b/i],
  ["Git", /\bgit\b/i],
  ["REST API", /\brest(?:ful)?\s+apis?\b/i],
  ["CI/CD", /\bci\/cd\b/i],
  ["Linux", /\blinux\b/i],
  ["Machine Learning", /\bmachine learning|\bml\b/i],
  ["Data Analysis", /\bdata analysis|\banalytics\b/i],
  ["Excel", /\bexcel\b/i],
  ["Salesforce", /\bsalesforce\b/i],
  ["CRM", /\bcrm\b/i],
  ["SaaS", /\bsaas\b/i],
  ["Communication", /\bcommunication\b/i],
  ["Leadership", /\bleadership\b/i],
];

const EXPLICIT_EXP = /\b(?:minimum(?: of)?|at least|required:|\b)(\d{1,2})\s*(?:[–-]\s*(\d{1,2})\s*)?(?:\+\s*)?years?\s+(?:of\s+)?(?:relevant\s+|professional\s+|software\s+)?experience\b/i;

function stripHtml(html) {
  return String(html || "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractSkillHits(text) {
  const hits = [];
  for (const [label, regex] of SKILL_PATTERNS) {
    const match = text.match(regex);
    if (match) hits.push({ label, evidence: match[0] });
  }
  return hits;
}

async function fetchJson(endpoint) {
  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(10000), headers: { Accept: "application/json" } });
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) return { status: res.status, data: null };
    return { status: 200, data: await res.json() };
  } catch {
    return { status: 0, data: null };
  }
}

const db = createClient(url, key, { auth: { persistSession: false } });
const now = new Date();
const nowIso = now.toISOString();
const cutoff30 = now.getTime() - 30 * 86400000;

// Fetch prioritized Greenhouse & Ashby pending active software/India rows
const { data: candidates, error } = await db
  .from("jobs")
  .select("id, source, external_id, company, title, city, country, remote, job_type, source_url, apply_url, requirements, skills")
  .eq("status", "active")
  .eq("verification_status", "pending")
  .in("source", ["greenhouse", "ashby"])
  .or("country.ilike.%india%,title.ilike.%react%,title.ilike.%frontend%,title.ilike.%front-end%,title.ilike.%full stack%,title.ilike.%fullstack%,title.ilike.%javascript%,title.ilike.%next.js%")
  .limit(LIMIT);

if (error) throw error;

const ashbyCache = new Map();
const stats = {
  checked: 0,
  verified: 0,
  fresh30d: 0,
  indiaVerified: 0,
  remoteVerified: 0,
  withSkills: 0,
  withExperience: 0,
  withBoth: 0,
  expired404: 0,
  unavailable: 0,
  examples: [],
};

for (const job of candidates || []) {
  stats.checked++;
  const sep = String(job.external_id || "").indexOf(":");
  if (sep <= 0) { stats.unavailable++; continue; }
  const board = job.external_id.slice(0, sep);
  const jobId = job.external_id.slice(sep + 1);

  let postedAt = null;
  let officialUrl = null;
  let rawDescription = "";

  if (job.source === "greenhouse") {
    const { status, data } = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(jobId)}`);
    if (status === 404) {
      await db.from("jobs").update({ status: "expired", closed_at: nowIso, last_verified_at: nowIso }).eq("id", job.id);
      stats.expired404++;
      continue;
    }
    if (status !== 200 || !data) { stats.unavailable++; continue; }
    postedAt = data.first_published || data.updated_at || null;
    officialUrl = recruitmentUrl(data.absolute_url)?.href || null;
    rawDescription = stripHtml(data.content);
  } else if (job.source === "ashby") {
    if (!ashbyCache.has(board)) {
      const { status, data } = await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`);
      ashbyCache.set(board, status === 200 && Array.isArray(data?.jobs) ? data.jobs : null);
    }
    const boardJobs = ashbyCache.get(board);
    if (!boardJobs) { stats.unavailable++; continue; }
    const found = boardJobs.find(item => item.id === jobId);
    if (!found) {
      await db.from("jobs").update({ status: "expired", closed_at: nowIso, last_verified_at: nowIso }).eq("id", job.id);
      stats.expired404++;
      continue;
    }
    postedAt = found.publishedAt || null;
    officialUrl = recruitmentUrl(found.jobUrl || found.applyUrl)?.href || null;
    rawDescription = stripHtml(found.descriptionPlain || found.descriptionHtml);
  }

  const parsedDate = postedAt ? new Date(postedAt) : null;
  if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate > now || !officialUrl) {
    stats.unavailable++;
    continue;
  }

  const combined = `${job.title || ""} ${rawDescription}`;
  const det = extractRequirements({ description: rawDescription, location: [job.city, job.country].filter(Boolean).join(", "), remote: Boolean(job.remote) });
  const hits = extractSkillHits(combined);
  const skills = [...new Set([...(Array.isArray(job.skills) ? job.skills : []), ...hits.map(h => h.label)])];
  const expMatch = combined.match(EXPLICIT_EXP);
  const rawMin = det.minimumMonths ?? (expMatch ? Number(expMatch[1]) * 12 : null);
  const minimumMonths = rawMin != null && rawMin <= 180 ? rawMin : null;
  const rawMax = det.maximumMonths ?? (expMatch?.[2] ? Number(expMatch[2]) * 12 : null);
  const maximumMonths = rawMax != null && rawMax <= 240 ? rawMax : null;
  const employmentType = ["full-time", "part-time", "contract", "freelance", "internship"].includes(job.job_type) ? job.job_type : undefined;

  const requirements = {
    ...det,
    ...(minimumMonths != null ? { minimumMonths } : {}),
    ...(maximumMonths != null ? { maximumMonths } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(skills.length ? { preferredSkills: skills } : {}),
    extractionVersion: "2.0.0",
    extractedAt: nowIso,
    extractionEvidence: hits.slice(0, 12).map(h => `${h.label}: "${h.evidence}"`),
    // Official English ATS listings with clear extracted evidence still keep requiresReview if explicit mandatory clause needs review
  };

  const { error: upErr } = await db.from("jobs").update({
    original_posted_at: parsedDate.toISOString(),
    last_verified_at: nowIso,
    verification_status: "employer",
    canonical_url: canonicalRecruitmentUrl(officialUrl),
    apply_url: officialUrl,
    skills,
    requirements,
    source_content: { title: job.title, description: rawDescription.slice(0, 15000), language: "en" },
  }).eq("id", job.id);
  if (upErr) { stats.unavailable++; continue; }

  stats.verified++;
  const isFresh = parsedDate.getTime() >= cutoff30;
  if (isFresh) stats.fresh30d++;
  if (/india/i.test(job.country || "")) stats.indiaVerified++;
  if (job.remote) stats.remoteVerified++;
  if (skills.length) stats.withSkills++;
  if (minimumMonths != null) stats.withExperience++;
  if (skills.length && minimumMonths != null) stats.withBoth++;
  if (stats.examples.length < 5 && isFresh && skills.length) {
    stats.examples.push({
      source: job.source,
      company: job.company,
      title: job.title,
      location: [job.city, job.country].filter(Boolean).join(", "),
      original_posted_at: parsedDate.toISOString(),
      officialUrl,
      skills,
      minimumMonths,
      requiresReview: Boolean(requirements.requiresReview),
    });
  }
}

await db.from("job_recommendation_cache").delete().neq("cache_key", "");
console.log(JSON.stringify(stats, null, 2));
