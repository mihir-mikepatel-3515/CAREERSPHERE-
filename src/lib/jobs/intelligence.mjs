import { z } from "zod";
import { skillName, transferableSkill } from "./compatibility-skills.mjs";

export const SCORING_VERSION = "2.0.1";
export const DEFAULT_MINIMUM_SCORE = 20;
export const EXCELLENT_MATCH_THRESHOLD = 80;
export const weights = { skills: 40, experience: 25, role: 10, education: 10, location: 10, salary: 5 };
export const defaults = {
  enabled: true, minimumScore: DEFAULT_MINIMUM_SCORE, maximumAge: 30, refreshSeconds: 60, sort: "best-match",
  translation: true, crossVerification: true, weights,
  search:{typoTolerance:true,equivalentTitles:true,categories:[],sponsorshipFilters:true},
};

export function classifyCompatibility(score) {
  if (!Number.isFinite(score)) return { label: "Not Enough Data", priority: "Excluded" };
  if (score >= EXCELLENT_MATCH_THRESHOLD) return { label: "Excellent Match", priority: "Highest" };
  if (score >= 60) return { label: "Strong Match", priority: "High" };
  if (score >= 40) return { label: "Moderate Match", priority: "Medium" };
  if (score >= DEFAULT_MINIMUM_SCORE) return { label: "Potential Match", priority: "Low" };
  return { label: "Unsuitable", priority: "Excluded" };
}
export const verifiedStates = ["employer", "government", "cross-verified", "admin-reviewed"];
export const verificationStates = [...verifiedStates, "pending", "conflicting", "expired", "suspicious", "rejected"];
export const matchSorts = ["best-match", "relevance", "newest", "nearest", "salary-desc", "salary-asc", "deadline", "verified"];
const parts = z.array(z.string().trim().min(1).max(100)).max(25).default([]);
const optionalNumber = z.number().finite().positive().optional();
const experienceMonths = z.number().int().min(0).max(720).optional();
export const preferencesSchema = z.object({
  titles: parts, industries: parts, locations: parts, country: z.string().trim().max(100).default(""),
  distance: z.union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)]).optional(),
  workplace: z.enum(["", "remote", "hybrid", "on-site"]).default(""),
  minimumExperienceMonths:experienceMonths, maximumExperienceMonths:experienceMonths,
  salary: optionalNumber, currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
  employment: parts, relocation: z.boolean().default(false), authorization: parts, categories: parts, transitions: parts,
}).strict().refine(preferences => preferences.minimumExperienceMonths == null || preferences.maximumExperienceMonths == null ||
  preferences.minimumExperienceMonths <= preferences.maximumExperienceMonths,"Preferred experience minimum exceeds the maximum.");
export const requirementsSchema = z.object({
  mandatorySkills: parts.optional(), preferredSkills: parts.optional(), qualifications: parts.optional(),
  visaSponsorship:z.enum(["offered","not-offered"]).optional(),
  certifications: parts.optional(), languages: parts.optional(), remoteCountries: parts.optional(),
  preferredQualifications:parts.optional(), preferredCertifications:parts.optional(), preferredLanguages:parts.optional(),
  languageProficiencies:z.array(z.object({language:z.string().trim().min(1).max(60),
    level:z.enum(["Basic","Intermediate","Advanced","Fluent","Native","A1","A2","B1","B2","C1","C2"])}).strict()).max(15).optional(),
  workAuthorization: parts.optional(), responsibilities: parts.optional(),
  workplace: z.enum(["remote","hybrid","on-site"]).optional(), remoteWorldwide: z.boolean().optional(),
  minimumMonths: z.number().int().min(0).max(720).optional(), maximumMonths: z.number().int().min(0).max(720).optional(),
  industry: z.string().max(100).optional(), district: z.string().max(100).optional(),
  employmentType: z.enum(["full-time","part-time","contract","freelance","internship"]).optional(),
  salaryPeriod: z.enum(["annual","monthly","hourly","lpa"]).optional(),
  weeklyHours: z.number().positive().max(168).optional(),
  longRunning: z.boolean().optional(),
  postalCode: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/).optional(),
}).strict().refine(value => value.maximumMonths == null || value.minimumMonths == null || value.maximumMonths >= value.minimumMonths,
  "Maximum experience must be at least the minimum.");
export const settingsSchema = z.object({
  enabled: z.boolean(), minimumScore: z.number().min(DEFAULT_MINIMUM_SCORE).max(100), maximumAge: z.number().int().min(1).max(30),
  refreshSeconds: z.number().int().min(30).max(900), sort: z.enum(matchSorts),
  translation: z.boolean(), crossVerification: z.boolean(),
  search:z.object({typoTolerance:z.boolean(),equivalentTitles:z.boolean(),categories:parts,sponsorshipFilters:z.boolean()})
    .strict().default(defaults.search),
  weights: z.object(Object.fromEntries(Object.keys(weights).map(key => [key,z.number().int().min(0).max(100)]))).strict()
    .refine(value => Object.values(value).reduce((sum, n) => sum + n, 0) === 100, "Weights must total 100."),
}).strict();

const aliases = new Map(Object.entries({ "react.js":"react", reactjs:"react", "node.js":"nodejs", "node js":"nodejs",
  postgres:"postgresql", bangalore:"bengaluru", bombay:"mumbai", calcutta:"kolkata", gurgaon:"gurugram", billimora:"bilimora", ahmadabad:"ahmedabad", us:"united states", usa:"united states",
  in:"india", uk:"united kingdom", "chartered accountant":"ca" }));
export function normalized(value) {
  const text = String(value ?? "").normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
  return aliases.get(text) || text;
}
const englishRegions = new Intl.DisplayNames(["en"],{type:"region",fallback:"none"});
const countryName = value => {
  const text = normalized(value);
  return /^[a-z]{2}$/.test(text) ? normalized(englishRegions.of(text.toUpperCase()) || text) : text;
};
const europe = new Set("AL AD AT BA BE BG BY CH CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA".split(" ").map(countryName));
const europeanUnion = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ").map(countryName));
function matchesCountry(value, allowed) {
  const country = countryName(value);
  return Boolean(country) && allowed.some(entry => {
    const region = normalized(entry);
    if (region==="europe") return europe.has(country);
    if (region==="eu" || region==="european union") return europeanUnion.has(country);
    return country===countryName(entry);
  });
}
export function meetsLanguageLevel(documented, required) {
  const bands = ["basic","intermediate","advanced","fluent","native"];
  const cefr = ["a1","a2","b1","b2","c1","c2"];
  const minimum = normalized(required);
  const scale = cefr.includes(minimum) ? cefr : bands;
  return scale.includes(minimum) && scale.indexOf(normalized(documented))>=scale.indexOf(minimum);
}
const list = value => Array.isArray(value) ? value : [];
const terms = value => normalized(value).split(/[^\p{L}\p{N}+#.]+/u).filter(word => word.length > 1 &&
  !["senior","junior","lead","the","and","for","with","developer","engineer","manager","specialist"].includes(word));
const tokens = value => new Set(terms(value));
const field = (row, ...keys) => keys.map(key => row?.[key]).find(value => typeof value === "string" && value.trim());
const matches = (value, options) => options.some(option => normalized(value) === normalized(option));
const month = value => {
  const text = String(value || "");
  if (!/^\d{4}-(0[1-9]|1[0-2])(?:-\d\d)?$/.test(text)) return null;
  return Number(text.slice(0,4)) * 12 + Number(text.slice(5,7)) - 1;
};
const present = (row, now) => row.isCurrent || row.currentlyWorking || row.currentlyWorkingHere ||
  /^(present|current)$/i.test(row.endDate || "") ? now : month(row.endDate);

export function relevantMonths(rows, role, now = new Date()) {
  const jobTokens = tokens(role);
  const nowMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const spans = list(rows).flatMap(row => {
    const title = field(row,"jobTitle","title","role");
    if (!title || /\b(intern\w*|trainee|apprentice\w*|training)\b/i.test(title + " " + (row.employmentType || ""))) return [];
    const same = normalized(title) === normalized(role) || terms(title).some(word => jobTokens.has(word));
    const start = month(row.startDate);
    const end = present(row, nowMonth);
    return same && start !== null && end !== null && end >= start && start <= nowMonth
      ? [[start, Math.min(end, nowMonth) + (end < nowMonth ? 1 : 0)]] : [];
  }).sort((a,b) => a[0]-b[0]);
  let total = 0;
  let through = 0;
  for (const [start,end] of spans) {
    total += Math.max(0, end - Math.max(start,through));
    through = Math.max(through,end);
  }
  return total;
}

export function annualAmount(amount, period, weeklyHours) {
  if (!Number.isFinite(Number(amount)) || amount == null || amount === "") return null;
  const yearlyHours = Number.isFinite(weeklyHours) && weeklyHours > 0 && weeklyHours <= 168 ? weeklyHours*52 : null;
  const scale = { annual: 1, monthly: 12, hourly:yearlyHours, lpa: 100000 }[period];
  return scale ? Number(amount)*scale : null;
}

export const verificationPriority = { employer: 0, government: 0, "cross-verified": 1, "admin-reviewed": 2 };
export function assessVacancy(job, profile, prefs, settings = defaults, now = new Date()) {
  const r = job.requirements || {};
  const checks = {};
  const age = (now.getTime()-Date.parse(job.original_posted_at))/86400000;
  const verificationAge = (now.getTime()-Date.parse(job.last_verified_at))/86400000;
  const deadline = Date.parse(job.expires_at);
  const extended = deadline > now.getTime() && (job.verification_status === "government" ||
    (job.source === "jobtech" && job.verification_status === "cross-verified") ||
    (job.verification_status === "admin-reviewed" && r.longRunning === true));
  checks.vacancy = job.status === "active" && !job.closed_at && !["careersphere-sample","careersphere"].includes(job.source) &&
    Object.hasOwn(verificationPriority,job.verification_status) && age >= 0 && (age <= settings.maximumAge || extended) &&
    verificationAge >= 0 && verificationAge <= (age >= 14 ? 3 : 7) &&
    (!job.expires_at || Date.parse(job.expires_at) > now.getTime());

  const candidateSkillList = [...new Set([...list(profile.technicalSkills), ...list(profile.softSkills), ...list(profile.skills)]
    .map(value => skillName(typeof value === "string" ? value : field(value,"skillName","name","skill"))).filter(Boolean))];
  const skills = new Set(candidateSkillList);
  const mandatory = [...new Set(list(r.mandatorySkills).map(skillName).filter(Boolean))];
  const mandatorySet = new Set(mandatory);
  const preferred = [...new Set([...list(r.preferredSkills), ...list(job.skills)].map(skillName).filter(Boolean))]
    .filter(skill => !mandatorySet.has(skill));
  const desired = [...mandatory, ...preferred];
  const matchingSkills = desired.filter(skill => skills.has(skill));
  const partiallyMatchedSkills = desired.filter(skill => !skills.has(skill) && candidateSkillList.some(actual => transferableSkill(actual, skill)));
  const missingSkills = desired.filter(skill => !skills.has(skill) && !partiallyMatchedSkills.includes(skill));
  checks.skills = mandatory.every(skill => skills.has(skill));
  const skillFactor = (() => {
    if (!desired.length) return null;
    let earned = 0;
    let maxPts = 0;
    for (const skill of desired) {
      const weight = mandatorySet.has(skill) ? 2 : 1;
      maxPts += weight;
      if (skills.has(skill)) earned += weight;
      else if (partiallyMatchedSkills.includes(skill)) earned += weight * 0.5;
    }
    return maxPts > 0 ? earned / maxPts : null;
  })();

  const months = relevantMonths(profile.workExperience, job.title, now);
  checks.experience = r.minimumMonths == null ? true : months >= r.minimumMonths;
  if (r.maximumMonths != null) checks.experience &&= months <= r.maximumMonths;
  checks.experiencePreference =
    (prefs.minimumExperienceMonths == null || (r.minimumMonths != null && r.minimumMonths >= prefs.minimumExperienceMonths)) &&
    (prefs.maximumExperienceMonths == null || (r.minimumMonths != null && (r.maximumMonths ?? r.minimumMonths)<=prefs.maximumExperienceMonths));
  const education = list(profile.education).flatMap(row => [row.degree, row.degreeName, row.fieldOfStudy, [row.degree ?? row.degreeName,row.fieldOfStudy].filter(Boolean).join(" ")]).filter(Boolean);
  const credentials = [...education, ...list(profile.certifications).map(row => field(row,"certificationName","name","title"))].filter(Boolean);
  const languages = list(profile.languages).map(row => typeof row === "string" ? row : field(row,"language","languageName","name")).filter(Boolean);
  checks.qualifications = list(r.qualifications).every(value => matches(value,education)) &&
    list(r.certifications).every(value => matches(value,credentials));
  checks.languages = list(r.languages).every(value => matches(value,languages)) &&
    list(r.languageProficiencies).every(rule=>list(profile.languages).some(row=>
      normalized(field(row,"language","languageName","name"))===normalized(rule.language) &&
      meetsLanguageLevel(field(row,"overallProficiency","proficiency","proficiencyLevel","level","speaking"),rule.level)));

  const candidateTitles = [profile.professionalHeadline,
    ...list(profile.workExperience).map(row => field(row,"jobTitle","title"))].filter(Boolean);
  const titleTokens = [...tokens(job.title)];
  const roleFit = candidateTitles.reduce((best,title) => Math.max(best,normalized(title) === normalized(job.title) ? 1 :
    titleTokens.length ? titleTokens.filter(token => tokens(title).has(token)).length/titleTokens.length : 0),0);
  checks.role = roleFit >= .5;
  const mode = r.workplace || (job.remote ? "remote" : "");
  const locationEvidence = [job.city,job.state,job.country,r.district].filter(Boolean);
  const selectedCountry = prefs.country || profile.personalInfo?.country || "";
  const allowed = list(r.remoteCountries);
  const worldwide = r.remoteWorldwide === true;
  checks.workplace = !prefs.workplace || prefs.workplace === mode;
  checks.geography = mode === "remote" ? (worldwide || (!!selectedCountry && matchesCountry(selectedCountry,allowed))) :
    (!prefs.country || matchesCountry(job.country,[prefs.country]) || prefs.relocation) &&
    (prefs.distance ? job.profile_km != null && job.profile_km <= prefs.distance :
      !prefs.locations.length || prefs.locations.some(place => matches(place,locationEvidence)) || prefs.relocation);
  checks.requirements = !r.requiresReview;
  checks.authorization = list(r.workAuthorization).every(value => matchesCountry(value,prefs.authorization));
  checks.categories = (!prefs.industries.length || matches(r.industry || job.category,prefs.industries)) &&
    (!prefs.categories.length || matches(job.category,prefs.categories));
  const salary = annualAmount(job.salary_max ?? job.salary_min,r.salaryPeriod,r.weeklyHours);
  const salaryComparable = Boolean(prefs.salary && salary != null && normalized(job.currency) === normalized(prefs.currency));
  const salaryFit = Boolean(salaryComparable && salary >= prefs.salary);
  const activeWeights = settings.weights?.skills != null && settings.weights?.location != null && settings.weights?.salary != null
    ? settings.weights : weights;
  const experienceFactor = r.minimumMonths != null
    ? (checks.experience ? 1 : (r.minimumMonths > 0 && months > 0 ? Math.min(0.9, months / r.minimumMonths) : 0))
    : null;
  const educationParts = [
    ...(list(r.qualifications).length ? [list(r.qualifications).filter(value => matches(value, education)).length / list(r.qualifications).length] : []),
    ...(list(r.certifications).length ? [list(r.certifications).filter(value => matches(value, credentials)).length / list(r.certifications).length] : []),
  ];
  const educationFactor = educationParts.length ? educationParts.reduce((a, b) => a + b, 0) / educationParts.length : null;
  const locationParts = [
    ...(mode === "remote" ? [Number(checks.geography)] : (prefs.locations.length || prefs.country || prefs.distance ? [Number(checks.geography)] : [])),
    ...(prefs.workplace && mode ? [Number(checks.workplace)] : []),
  ];
  const locationFactor = locationParts.length ? locationParts.reduce((a, b) => a + b, 0) / locationParts.length : null;
  const salaryParts = [
    ...(salaryComparable ? [Number(salaryFit)] : []),
    ...(prefs.employment.length && r.employmentType ? [Number(matches(r.employmentType, prefs.employment))] : []),
  ];
  const salaryFactor = salaryParts.length ? salaryParts.reduce((a, b) => a + b, 0) / salaryParts.length : null;
  const factors = {
    skills: skillFactor,
    experience: experienceFactor,
    role: candidateTitles.length ? roleFit : null,
    education: educationFactor,
    location: locationFactor,
    salary: salaryFactor,
  };
  const scoreBreakdown = Object.fromEntries(Object.entries(factors).map(([key,value]) => [key, value === null ? 0 : Math.round(value * (activeWeights[key] ?? 0) * 100) / 100]));
  const applicableWeight = Object.keys(factors).reduce((sum,key) => sum + (factors[key] === null ? 0 : (activeWeights[key] ?? 0)),0);
  const earnedPoints = Object.values(scoreBreakdown).reduce((sum,value) => sum + value, 0);
  const hasSkillsEvidence = desired.length > 0 || r.noSkillsRequired === true;
  const hasExperienceEvidence = r.minimumMonths != null || r.noExperienceRequired === true;
  const hasMeaningfulRequirements = hasSkillsEvidence && hasExperienceEvidence;
  const hasEnoughData = hasMeaningfulRequirements && applicableWeight >= 40;
  const score = hasEnoughData ? Math.round((earnedPoints / applicableWeight) * 1000) / 10 : null;
  const coverage = applicableWeight;
  const eligible = Object.values(checks).every(Boolean);
  const classification = classifyCompatibility(score);
  return { eligible, hasEnoughData, scoringVersion: SCORING_VERSION, factors,
    visible: eligible && hasEnoughData && meetsThreshold(score, settings.minimumScore),
    score, coverage, earnedPoints: Math.round(earnedPoints * 10) / 10, applicablePoints: applicableWeight,
    tier: classification.label, priority: classification.priority,
    scoreBreakdown, checks, matchingSkills, partiallyMatchedSkills, missingSkills, months, minimumMonths:r.minimumMonths ?? null,
    maximumMonths:r.maximumMonths ?? null, qualifications:list(r.qualifications), salary, mode,
    matchedQualifications:list(r.qualifications).filter(value => matches(value,education)),
    preferences:{location:prefs.locations.join(", ") || prefs.country,workplace:prefs.workplace,salary:prefs.salary ?? null,currency:prefs.currency},
    workLocation:[job.city,job.state,job.country].filter(Boolean).join(", "), jobCurrency:job.currency || null };

}

export function meetsThreshold(score, minimum = DEFAULT_MINIMUM_SCORE) {
  return Number.isFinite(score) && score >= Math.max(DEFAULT_MINIMUM_SCORE, minimum);
}

export function rankVacancies(matches, sort) {
  const order = sort === "salary" ? "salary-desc" : sort;
  const byAge = (a,b) => Date.parse(b.job.original_posted_at)-Date.parse(a.job.original_posted_at);
  const value = {
    relevance: item => -(item.job.search_relevance || 0),
    newest: item => -Date.parse(item.job.original_posted_at),
    nearest: item => item.job.km ?? Infinity,
    deadline: item => item.job.expires_at ? Date.parse(item.job.expires_at) : Infinity,
    verified: item => -Date.parse(item.job.last_verified_at),
    "salary-desc": item => item.match.salary == null ? Infinity : -item.match.salary,
    "salary-asc": item => item.match.salary ?? Infinity,
  }[order];
  return matches.sort((a,b) => {
    if (order?.startsWith("salary") && a.match.salary != null && b.match.salary != null && a.job.currency !== b.job.currency) {
      return String(a.job.currency).localeCompare(String(b.job.currency));
    }
    return (value ? value(a)-value(b) || 0 : 0) || b.match.score-a.match.score ||
      (b.job.search_relevance || 0)-(a.job.search_relevance || 0) || verificationPriority[a.job.verification_status]-verificationPriority[b.job.verification_status] || byAge(a,b) ||
      (a.job.km ?? Infinity)-(b.job.km ?? Infinity) || a.job.id.localeCompare(b.job.id);
  });
}

export function parseJobQuery(query) {
  const text = String(query || "").trim();
  if (!text.includes(",")) {
    const location = text.match(/^(.+?)\s+in\s+([\p{L} -]{2,70})$/iu);
    return location ? {title:location[1],city:normalized(location[2])} : null;
  }
  const [first,...parts] = text.split(",").map(part => part.trim());
  const primary = first.match(/^(.+?)\s+in\s+([\p{L} -]+)$/iu);
  const filters = primary ? { title: primary[1], city: normalized(primary[2]) } : { title:first };
  for (const part of parts) {
    const years = part.match(/^(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?\s+years?(?:\s+experience)?$/i);
    const salary = part.match(/^₹\s*(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*lpa$/i);
    const posted = part.match(/^posted within (\d+|seven|one|three|fourteen|thirty) days?$/i);
    if (years) {
      filters.experienceMin = Number(years[1])*12;
      filters.experienceMax = Number(years[2] || years[1])*12;
    } else if (salary) {
      filters.salaryMin = Number(salary[1])*100000;
      if (salary[2]) filters.salaryMax = Number(salary[2])*100000;
      filters.currency = "INR";
    } else if (posted) {
      const value = posted[1].toLowerCase();
      filters.days = Number(value) || {one:1,three:3,seven:7,fourteen:14,thirty:30}[value];
    } else if (["remote","hybrid","on-site"].includes(normalized(part))) filters.workMode = normalized(part);
    else if (["full-time","part-time","contract","internship","freelance"].includes(normalized(part))) filters.jobType = normalized(part);
    else return null;
  }
  return filters;
}

export function matchesStrictFilters(job, filter) {
  const r = job.requirements || {};
  const salaryMin = annualAmount(job.salary_min,r.salaryPeriod,r.weeklyHours);
  const salaryMax = annualAmount(job.salary_max,r.salaryPeriod,r.weeklyHours);
  const skills = [...list(job.skills),...list(r.mandatorySkills),...list(r.preferredSkills)];
  return (!filter.skills || filter.skills.split(",").filter(value=>value.trim()).every(skill => skills.some(item=>skillName(item)===skillName(skill)))) &&
    (!filter.visaSponsorship || r.visaSponsorship===filter.visaSponsorship) &&
    (!filter.workAuthorization || list(r.workAuthorization).some(country=>matchesCountry(filter.workAuthorization,[country]))) &&
    (!filter.preferredRadius || (job.profile_km != null && job.profile_km<=filter.preferredRadius)) &&
    (!filter.postalCode || (r.postalCode != null &&
      normalized(r.postalCode).replace(/[ -]/g,"") === normalized(filter.postalCode).replace(/[ -]/g,""))) &&
    (!filter.currency || normalized(job.currency) === normalized(filter.currency)) &&
    (filter.salaryMin == null || ((salaryMax ?? salaryMin) != null && (salaryMax ?? salaryMin) >= filter.salaryMin)) &&
    (filter.salaryMax == null || ((salaryMin ?? salaryMax) != null && (salaryMin ?? salaryMax) <= filter.salaryMax)) &&
    (filter.experienceMin == null || (r.minimumMonths != null && r.minimumMonths >= filter.experienceMin)) &&
    (filter.experienceMax == null || (r.minimumMonths != null && (r.maximumMonths ?? r.minimumMonths) <= filter.experienceMax));
}
