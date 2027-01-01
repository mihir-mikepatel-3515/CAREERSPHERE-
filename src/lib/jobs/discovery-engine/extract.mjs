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
  ["Data Analysis", /\bdata analysis|\banalytics\b|\bbusiness analyst\b|\bdata analyst\b/i],
  ["Power BI", /\bpower\s*bi\b/i],
  ["Tableau", /\btableau\b/i],
  ["Excel", /\bexcel\b/i],
  ["Jira", /\bjira\b/i],
  ["Agile", /\bagile\b/i],
  ["Scrum", /\bscrum\b/i],
  ["Requirements Gathering", /\brequirements?\s+gathering|\bbusiness requirements\b|\bbrd\b/i],
  ["Stakeholder Management", /\bstakeholder\s+management|\bstakeholders?\b/i],
  ["Product Management", /\bproduct management|\bproduct manager\b/i],
  ["UAT", /\buat\b|user acceptance testing/i],
  ["Figma", /\bfigma\b/i],
  ["SAP", /\bsap\b/i],
  ["ERP", /\berp\b/i],
  ["Salesforce", /\bsalesforce\b/i],
  ["CRM", /\bcrm\b/i],
  ["SaaS", /\bsaas\b/i],
  ["Accounting", /\baccounting|\bfinance\b|\baudit\b/i],
  ["Project Management", /\bproject management|\bprojektledare\b/i],
  ["Communication", /\bcommunication|\bkommunikation\b/i],
  ["Leadership", /\bleadership|\bledarskap\b/i],
  ["Problem Solving", /\bproblem[- ]solving\b/i],
  ["Swedish", /\bswedish|\bsvenska\b/i],
  ["English", /\benglish|\bengelska\b/i],
];

const NO_EXP_PATTERN = /\b(?:no (?:prior |previous )?experience (?:required|necessary)|freshers? (?:welcome|eligible|can apply)|entry[- ]level|0\s*[–-]\s*[12]\s*years?)\b/i;
const EXP_PATTERN = /\b(?:minimum(?: of)?|at least|required:|\b)(\d{1,2})\s*(?:[–-]\s*(\d{1,2})\s*)?(?:\+\s*)?(?:years?|yrs?|års?)\s+(?:of\s+)?(?:relevant\s+|professional\s+|software\s+|work\s+|industry\s+)?(?:experience|erfarenhet)\b/i;
const MONTHS_PATTERN = /\b(\d{1,2})\s*(?:\+\s*)?months?\s+(?:of\s+)?(?:relevant\s+|professional\s+)?experience\b/i;
const EDUCATION_PATTERN = /\b(bachelor(?:'s)?|b\.?tech|b\.?e\.?|b\.?sc|b\.?com|master(?:'s)?|m\.?tech|mba|m\.?sc|phd|diploma)\b/i;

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

  const noExpHit = combined.match(NO_EXP_PATTERN);
  const expMatch = combined.match(EXP_PATTERN);
  const monthsMatch = !expMatch ? combined.match(MONTHS_PATTERN) : null;
  const rawMin = job.requirements?.minimumMonths ?? det.minimumMonths
    ?? (expMatch ? Number(expMatch[1]) * 12 : monthsMatch ? Number(monthsMatch[1]) : noExpHit ? 0 : null);
  const minimumMonths = rawMin != null && rawMin <= 180 ? rawMin : null;
  const rawMax = job.requirements?.maximumMonths ?? det.maximumMonths ?? (expMatch?.[2] ? Number(expMatch[2]) * 12 : null);
  const maximumMonths = rawMax != null && rawMax <= 240 ? rawMax : null;
  const eduHit = combined.match(EDUCATION_PATTERN);
  const qualifications = [...new Set([
    ...(job.requirements?.qualifications || []),
    ...(det.qualifications || []),
    ...(eduHit ? [eduHit[1]] : []),
  ])];

  return {
    skills,
    requirements: {
      ...det,
      ...(job.requirements || {}),
      ...(minimumMonths != null ? { minimumMonths } : {}),
      ...(maximumMonths != null ? { maximumMonths } : {}),
      ...(noExpHit ? { noExperienceRequired: true } : {}),
      ...(qualifications.length ? { qualifications } : {}),
      ...(skills.length ? { preferredSkills: skills } : {}),
      extractionVersion: "2.0.2",
      extractionEvidence: [
        ...hits.slice(0, 10).map(h => `${h.label}: "${h.evidence}"`),
        ...(noExpHit ? [`noExperienceRequired: "${noExpHit[0]}"`] : []),
        ...(eduHit ? [`education: "${eduHit[0]}"`] : []),
      ],
    },
  };
}
