import { createClient } from "@supabase/supabase-js";
import { extractRequirements } from "../src/lib/jobs/verification.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (url !== "http://127.0.0.1:54321" || !key) {
  throw new Error("Refusing to run: requires isolated local Supabase (http://127.0.0.1:54321).");
}

const EXTRACTION_VERSION = "2.0.0";
const SKILL_PATTERNS = [
  // Tech / Engineering / Data
  ["React", /\breact(?:\.js|js)?\b/i],
  ["TypeScript", /\btypescript\b/i],
  ["JavaScript", /\bjavascript\b/i],
  ["Node.js", /\bnode(?:\.js|js)?\b/i],
  ["Python", /\bpython\b/i],
  ["Java", /\bjava\b(?!script)/i],
  ["C#", /\bc#\b/i],
  ["C++", /\bc\+\+/i],
  ["SQL", /\bsql\b/i],
  ["PostgreSQL", /\bpostgres(?:ql)?\b/i],
  ["AWS", /\baws\b|amazon web services/i],
  ["Azure", /\bazure\b/i],
  ["GCP", /\bgcp\b|google cloud/i],
  ["Docker", /\bdocker\b/i],
  ["Kubernetes", /\bkubernetes|k8s\b/i],
  ["Git", /\bgit\b/i],
  ["REST API", /\brest\s+apis?\b|\bapis?\b/i],
  ["IoT", /\biot\b/i],
  ["CI/CD", /\bci\/cd\b/i],
  ["Linux", /\blinux\b/i],
  ["Excel", /\bexcel\b/i],
  ["Salesforce", /\bsalesforce\b/i],
  ["CRM", /\bcrm\b/i],
  ["SaaS", /\bsaas\b/i],
  ["AI", /\bartificial intelligence\b|\b\bAI\b/],
  // Healthcare / Education / Operations / Sales (English + Swedish)
  ["Physiotherapy", /\b(?:physiotherap\w*|fysioterapeut\w*)\b/i],
  ["Elderly Care", /\b(?:elderly care|äldreomsorg|äldre)\b/i],
  ["Teaching", /\b(?:teaching|teacher|pedagog\w*|lärare|undervisning)\b/i],
  ["French", /\b(?:french|franska)\b/i],
  ["Spanish", /\b(?:spanish|spanska)\b/i],
  ["English", /\b(?:english|engelska)\b/i],
  ["Swedish", /\b(?:swedish|svenska)\b/i],
  ["Sales", /\b(?:sales|säljare|försäljning|utesäljare|account executive|account manager)\b/i],
  ["Customer Service", /\b(?:customer service|kundservice|kundrådgivare|kundtjänst)\b/i],
  ["Logistics", /\b(?:logistics|logistik|transport\w*|lager)\b/i],
  ["Procurement", /\b(?:procurement|purchas\w*|inköp\w*)\b/i],
  ["Automotive", /\b(?:automotive|fordon\w*|homologation)\b/i],
  ["Project Management", /\b(?:project management|projektledare|projektledning)\b/i],
  ["Product Ownership", /\b(?:product owner|produktägare)\b/i],
  ["Mechanical Maintenance", /\b(?:mekaniker|underhåll|maintenance)\b/i],
  ["Psychology", /\b(?:psykolog\w*|psychologist)\b/i],
  ["Account Management", /\b(?:account manager|kundansvarig)\b/i],
  ["B2B Sales", /\bb2b\b/i],
  ["Driving License", /\b(?:körkort|lastbilskörkort|driving licen[cs]e)\b/i],
  ["Teamwork", /\b(?:teamwork|samarbete|teamplayer|lagarbete)\b/i],
  ["Communication", /\b(?:communication|kommunikation|kommunikativ)\b/i],
  ["Leadership", /\b(?:leadership|ledarskap)\b/i],
];

const SWEDISH_EXPERIENCE = /\b(?:minst|minimum)\s+(\d{1,2})\s+års?\s+(?:erfarenhet|yrkeserfarenhet)/i;
const RANGE_EXPERIENCE = /\b(\d{1,2})\s*[–-]\s*(\d{1,2})\s*(?:years?|års?)\s+(?:of\s+)?(?:relevant\s+)?(?:experience|erfarenhet|yrkeserfarenhet)\b/i;

function extractSkills(text) {
  const matched = [];
  for (const [label, regex] of SKILL_PATTERNS) {
    const hit = text.match(regex);
    if (hit) matched.push({ label, evidence: hit[0] });
  }
  return matched;
}

const db = createClient(url, key, { auth: { persistSession: false } });
const nowIso = new Date().toISOString();

const { data: jobs, error } = await db
  .from("jobs")
  .select("id, title, company, city, country, remote, job_type, skills, requirements, snippet, source_content, verification_status, original_posted_at")
  .eq("status", "active")
  .in("verification_status", ["employer", "government", "cross-verified", "admin-reviewed"]);

if (error) throw error;

let updated = 0;
let withSkills = 0;
let withExperience = 0;
let withSufficientData = 0;
const skipped = [];

for (const job of jobs || []) {
  const existingReq = job.requirements && typeof job.requirements === "object" ? job.requirements : {};
  const description = String(job.source_content?.description || job.snippet || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (description.length < 30) {
    skipped.push({ id: job.id, reason: "description-too-short" });
    continue;
  }
  const combined = `${job.title || ""} ${description}`;
  const det = extractRequirements({
    description,
    location: [job.city, job.country].filter(Boolean).join(", "),
    remote: Boolean(job.remote),
  });
  const skillHits = extractSkills(combined);
  const extractedSkills = [...new Set([...(Array.isArray(job.skills) ? job.skills : []), ...skillHits.map(s => s.label)])];

  const swExp = combined.match(SWEDISH_EXPERIENCE);
  const rangeExp = !swExp ? combined.match(RANGE_EXPERIENCE) : null;
  const rawMin = existingReq.minimumMonths ?? det.minimumMonths ?? (swExp ? Number(swExp[1]) * 12 : rangeExp ? Number(rangeExp[1]) * 12 : null);
  const minimumMonths = rawMin != null && rawMin <= 180 ? rawMin : null;
  const rawMax = existingReq.maximumMonths ?? det.maximumMonths ?? (rangeExp ? Number(rangeExp[2]) * 12 : null);
  const maximumMonths = rawMax != null && rawMax <= 240 ? rawMax : null;
  const employmentType = existingReq.employmentType ?? (["full-time", "part-time", "contract", "freelance", "internship"].includes(job.job_type) ? job.job_type : undefined);

  const nextReq = {
    ...det,
    ...existingReq,
    ...(minimumMonths != null ? { minimumMonths } : {}),
    ...(maximumMonths != null ? { maximumMonths } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(extractedSkills.length ? { preferredSkills: [...new Set([...(existingReq.preferredSkills || []), ...extractedSkills])] } : {}),
    extractionVersion: EXTRACTION_VERSION,
    extractedAt: nowIso,
    extractionEvidence: skillHits.slice(0, 12).map(s => `${s.label}: "${s.evidence}"`),
  };

  if (extractedSkills.length > 0) withSkills++;
  if (minimumMonths != null) withExperience++;
  if (extractedSkills.length > 0 && minimumMonths != null) withSufficientData++;

  const { error: upErr } = await db
    .from("jobs")
    .update({ skills: extractedSkills, requirements: nextReq })
    .eq("id", job.id);
  if (upErr) throw upErr;
  updated++;
}

await db.from("job_recommendation_cache").delete().neq("cache_key", "");

console.log(JSON.stringify({
  scanned: jobs?.length || 0,
  updated,
  withSkills,
  withExperience,
  withSufficientData,
  skipped: skipped.length,
  extractionVersion: EXTRACTION_VERSION,
}, null, 2));
