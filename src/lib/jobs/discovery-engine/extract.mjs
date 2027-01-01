import { extractRequirements } from "../verification.mjs";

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
  ["Data Analysis", /\bdata analysis|\banalytics\b|\bbusiness analyst\b/i],
  ["Excel", /\bexcel\b/i],
  ["Salesforce", /\bsalesforce\b/i],
  ["CRM", /\bcrm\b/i],
  ["SaaS", /\bsaas\b/i],
  ["Project Management", /\bproject management|\bprojektledare\b/i],
  ["Communication", /\bcommunication|\bkommunikation\b/i],
  ["Leadership", /\bleadership|\bledarskap\b/i],
  ["Swedish", /\bswedish|\bsvenska\b/i],
  ["English", /\benglish|\bengelska\b/i],
];

const EXP_PATTERN = /\b(?:minimum(?: of)?|at least|required:|\b)(\d{1,2})\s*(?:[–-]\s*(\d{1,2})\s*)?(?:\+\s*)?(?:years?|års?)\s+(?:of\s+)?(?:relevant\s+|professional\s+|software\s+)?(?:experience|erfarenhet)\b/i;

export function extractStructuredJobFields(job) {
  const description = String(job.description || "").trim();
  const combined = `${job.title || ""} ${description}`;
  const det = extractRequirements({
    description,
    location: [job.city, job.state, job.country].filter(Boolean).join(", "),
    remote: Boolean(job.remote),
  });
  const hits = [];
  for (const [label, regex] of SKILL_PATTERNS) {
    const m = combined.match(regex);
    if (m) hits.push({ label, evidence: m[0] });
  }
  const skills = [...new Set([...(Array.isArray(job.skills) ? job.skills : []), ...hits.map(h => h.label)])];
  const expMatch = combined.match(EXP_PATTERN);
  const rawMin = job.requirements?.minimumMonths ?? det.minimumMonths ?? (expMatch ? Number(expMatch[1]) * 12 : null);
  const minimumMonths = rawMin != null && rawMin <= 180 ? rawMin : null;
  const rawMax = job.requirements?.maximumMonths ?? det.maximumMonths ?? (expMatch?.[2] ? Number(expMatch[2]) * 12 : null);
  const maximumMonths = rawMax != null && rawMax <= 240 ? rawMax : null;

  return {
    skills,
    requirements: {
      ...det,
      ...(job.requirements || {}),
      ...(minimumMonths != null ? { minimumMonths } : {}),
      ...(maximumMonths != null ? { maximumMonths } : {}),
      ...(skills.length ? { preferredSkills: skills } : {}),
      extractionVersion: "2.0.1",
      extractionEvidence: hits.slice(0, 10).map(h => `${h.label}: "${h.evidence}"`),
    },
  };
}
