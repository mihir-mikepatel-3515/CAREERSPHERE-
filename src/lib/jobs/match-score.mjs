const STOP_WORDS = new Set([
  "and", "the", "for", "with", "from", "that", "you", "are", "job", "role",
  "work", "experience", "years", "year", "team", "teamwork", "communication",
  "skills", "good", "strong", "ability", "using", "based", "required",
]);

export const MATCH_WEIGHTS = {
  role: 35,
  skills: 35,
  experience: 10,
  location: 10,
  education: 10,
};

export const RECOMMENDED_THRESHOLD = 20;
export const EXCELLENT_MATCH_THRESHOLD = 80;
export const IRRELEVANCE_CAP = 24;
export const RELEVANCE_BLEND = { query: 0.6, profile: 0.4 };
export const DEFAULT_HOURLY_ANNUAL_HOURS = 2080;

const SKILL_ALIASES = new Map([
  ["react.js", "react"],
  ["reactjs", "react"],
  ["react js", "react"],
  ["next.js", "nextjs"],
  ["nextjs", "nextjs"],
  ["next js", "nextjs"],
  ["node.js", "nodejs"],
  ["nodejs", "nodejs"],
  ["node js", "nodejs"],
  ["js", "javascript"],
  ["javascript", "javascript"],
  ["ts", "typescript"],
  ["type script", "typescript"],
  ["typescript", "typescript"],
  ["postgres", "postgresql"],
  ["postgresql", "postgresql"],
  ["mongo", "mongodb"],
  ["mongodb", "mongodb"],
  ["tailwind css", "tailwindcss"],
  ["tailwindcss", "tailwindcss"],
  ["tally prime", "tally"],
  ["tally erp 9", "tally"],
  ["tally erp9", "tally"],
  ["tally", "tally"],
  ["ms excel", "excel"],
  ["microsoft excel", "excel"],
  ["excel", "excel"],
  ["goods and services tax", "gst"],
  ["gst", "gst"],
  ["f&b", "food and beverage"],
  ["food & beverage", "food and beverage"],
  ["food and beverage", "food and beverage"],
  ["react native", "react native"],
  ["c++", "cpp"],
  ["cpp", "cpp"],
  ["c#", "csharp"],
  ["nosql", "nosql"],
  ["sql", "sql"],
  ["java", "java"],
  ["c", "c"],
]);

const ROLE_FAMILIES = [
  {
    family: "software",
    terms: [
      "full stack", "fullstack", "software developer", "software engineer",
      "web developer", "frontend", "front end", "front-end", "backend",
      "back end", "back-end", "mern", "react developer", "next.js developer",
      "nextjs developer", "node.js developer", "typescript developer",
      "javascript developer", "application developer", "sde",
    ],
  },
  {
    family: "accounting",
    terms: [
      "accountant", "accounts executive", "senior accountant", "chartered accountant",
      "ca", "bookkeeper", "tax", "gst", "audit", "auditor", "finance executive",
      "financial analyst", "accounts payable", "accounts receivable",
    ],
  },
  {
    family: "hospitality",
    terms: [
      "guest service", "hospitality", "hotel", "f&b", "food and beverage",
      "front office", "housekeeping", "steward", "chef", "banquet",
      "resort", "restaurant", "duty manager", "concierge",
    ],
  },
  {
    family: "engineering_core",
    terms: [
      "duty engineer", "maintenance engineer", "mechanical engineer",
      "electrical engineer", "civil engineer", "site engineer",
      "production engineer", "plant engineer", "hvac", "boiler", "technician",
    ],
  },
  {
    family: "design",
    terms: [
      "ui designer", "ux designer", "ui/ux", "product designer",
      "graphic designer", "visual designer", "web designer", "figma",
    ],
  },
  {
    family: "education",
    terms: [
      "teacher", "lecturer", "professor", "tutor", "faculty", "trainer",
      "academic", "instructor",
    ],
  },
  {
    family: "marketing_sales",
    terms: [
      "digital marketing", "seo", "social media", "sales executive",
      "business development", "marketing manager", "content writer",
    ],
  },
];

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#./&\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeSkill(value) {
  const cleaned = normalize(value).replace(/^[.-]+|[.-]+$/g, "");
  if (!cleaned) return "";
  return SKILL_ALIASES.get(cleaned) || cleaned;
}

function tokens(value) {
  return normalize(value)
    .split(/[\s,/]+/)
    .map((w) => w.trim())
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));
}

function hasExactSkillToken(haystack, canonicalSkill) {
  if (!haystack || !canonicalSkill) return false;
  const escaped = canonicalSkill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Prevent "java" matching "javascript", "c" matching "c++", "sql" matching "nosql", "react" matching "react native"
  if (canonicalSkill === "java") {
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?!script)(?:$|[^a-z0-9])`, "i").test(haystack);
  }
  if (canonicalSkill === "sql") {
    return new RegExp(`(?:^|[^a-z0-9no])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
  }
  if (canonicalSkill === "react") {
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?!\\s*native)(?:$|[^a-z0-9])`, "i").test(haystack);
  }
  if (canonicalSkill === "c") {
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?![+#a-z0-9])`, "i").test(haystack);
  }
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
}

function getSkillNames(section) {
  if (!Array.isArray(section)) return [];
  return section
    .map((item) =>
      typeof item === "string"
        ? item
        : item?.skillName || item?.name || item?.skill || item?.title || ""
    )
    .map(normalizeSkill)
    .filter(Boolean);
}

function detectRoleFamilies(text) {
  const norm = normalize(text);
  if (!norm) return new Set();
  const matched = new Set();
  for (const group of ROLE_FAMILIES) {
    if (group.terms.some((term) => norm.includes(term))) {
      matched.add(group.family);
    }
  }
  return matched;
}

function computeCandidateYears(profile) {
  const explicit = Number(profile?.totalExperienceYears ?? profile?.careerPreferences?.totalExperienceYears);
  if (Number.isFinite(explicit) && explicit >= 0) return explicit;
  const entries = Array.isArray(profile?.workExperience) ? profile.workExperience : [];
  const intervals = [];
  for (const item of entries) {
    const start = Date.parse(item?.startDate || "");
    if (!Number.isFinite(start)) continue;
    const end = item?.isCurrent ? Date.now() : Date.parse(item?.endDate || "");
    const safeEnd = Number.isFinite(end) && end >= start ? end : start + 180 * 86400000;
    intervals.push([start, safeEnd]);
  }
  if (!intervals.length) {
    const summaryText = `${profile?.professionalSummary || ""} ${entries.map((e) => e?.responsibilities || e?.description || "").join(" ")}`;
    const m = summaryText.match(/(\d+)\+?\s*(?:years?|yrs?)\b/i);
    if (m) return Number(m[1]);
    if (/\btwo\s+years?\b/i.test(summaryText)) return 2;
    if (/\bthree\s+years?\b/i.test(summaryText)) return 3;
    return null;
  }
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i += 1) {
    const last = merged[merged.length - 1];
    if (intervals[i][0] <= last[1]) {
      last[1] = Math.max(last[1], intervals[i][1]);
    } else {
      merged.push(intervals[i]);
    }
  }
  const totalMs = merged.reduce((sum, [s, e]) => sum + Math.max(0, e - s), 0);
  return Math.round((totalMs / (365.25 * 86400000)) * 10) / 10;
}

export function hasMeaningfulProfile(profile) {
  if (!profile || typeof profile !== "object") return false;
  const skills = [
    ...getSkillNames(profile.technicalSkills),
    ...getSkillNames(profile.softSkills),
    ...getSkillNames(profile.skills),
  ];
  const titles = [
    profile.professionalHeadline,
    profile.careerPreferences?.targetRole,
    profile.careerInterests,
    ...(Array.isArray(profile.workExperience) ? profile.workExperience.map((w) => w?.jobTitle || w?.title) : []),
  ].filter((v) => typeof v === "string" && v.trim());
  const edu = Array.isArray(profile.education) ? profile.education.filter((e) => e?.degree || e?.degreeName || e?.fieldOfStudy) : [];
  return skills.length > 0 || titles.length > 0 || edu.length > 0 || Boolean(profile.professionalSummary?.trim());
}

export function computeJobMatch(job, profile, options = {}) {
  if (!job || !hasMeaningfulProfile(profile)) {
    return {
      matchScore: null,
      matchedSkills: [],
      skillsNotInProfile: [],
      matchedReasons: [],
      scoreBreakdown: { role: 0, skills: 0, experience: 0, location: 0, education: 0 },
      isLimitedInfo: true,
      tier: "none",
    };
  }

  const matchedReasons = [];

  // 1. Role & Target Alignment (max 35)
  const targetRole = normalize(profile.careerPreferences?.targetRole || profile.careerInterests || "");
  const headline = normalize(profile.professionalHeadline || "");
  const pastTitles = (Array.isArray(profile.workExperience) ? profile.workExperience : [])
    .map((w) => normalize(w?.jobTitle || w?.title || ""))
    .filter(Boolean);
  const candidateTitles = [targetRole, headline, ...pastTitles].filter(Boolean);

  const jobTitleNorm = normalize(job.title || "");
  const jobTitleFam = detectRoleFamilies(`${job.title || ""} ${job.category || ""}`);
  const candPrimaryFam = detectRoleFamilies(targetRole || headline || pastTitles[0] || "");
  const candAllFam = detectRoleFamilies(candidateTitles.join(" "));

  let roleScore = 0;
  let matchedRoleLabel = "";
  if (targetRole && (jobTitleNorm.includes(targetRole) || targetRole.includes(jobTitleNorm))) {
    roleScore = MATCH_WEIGHTS.role;
    matchedRoleLabel = profile.careerPreferences?.targetRole || profile.careerInterests;
  } else if (headline && (jobTitleNorm.includes(headline) || headline.includes(jobTitleNorm))) {
    roleScore = MATCH_WEIGHTS.role;
    matchedRoleLabel = profile.professionalHeadline;
  } else if (candPrimaryFam.size > 0 && [...candPrimaryFam].some((f) => jobTitleFam.has(f))) {
    roleScore = 28;
    matchedRoleLabel = profile.careerPreferences?.targetRole || profile.professionalHeadline || pastTitles[0];
  } else if (candAllFam.size > 0 && [...candAllFam].some((f) => jobTitleFam.has(f))) {
    roleScore = 22;
    matchedRoleLabel = pastTitles[0] || profile.professionalHeadline;
  } else if (candidateTitles.length > 0) {
    // Only count specific non-generic title token overlap (ignore bare "engineer", "executive", "associate", "officer")
    const genericTitleWords = new Set(["engineer", "executive", "associate", "officer", "manager", "specialist", "lead", "senior", "junior", "trainee"]);
    const candTokens = new Set(candidateTitles.flatMap(tokens).filter((t) => !genericTitleWords.has(t)));
    const jobTokens = tokens(job.title || "").filter((t) => !genericTitleWords.has(t));
    const overlap = jobTokens.filter((t) => candTokens.has(t));
    if (overlap.length > 0) {
      roleScore = Math.min(24, Math.round((overlap.length / Math.max(1, jobTokens.length)) * 28));
      matchedRoleLabel = overlap.join(" ");
    }
  }
  if (roleScore >= 18 && matchedRoleLabel) {
    matchedReasons.push(`Role alignment: ${matchedRoleLabel}`);
  }

  // 2. Skills Overlap (max 35)
  const rawSkills = [
    ...getSkillNames(profile.technicalSkills),
    ...getSkillNames(profile.softSkills),
    ...getSkillNames(profile.skills),
  ];
  // Deduplicate keeping display-friendly original labels
  const skillDisplayMap = new Map();
  for (const sec of [profile.technicalSkills, profile.softSkills, profile.skills]) {
    if (!Array.isArray(sec)) continue;
    for (const item of sec) {
      const disp = typeof item === "string" ? item.trim() : (item?.skillName || item?.name || item?.skill || "").trim();
      const canon = normalizeSkill(disp);
      if (canon && !skillDisplayMap.has(canon)) skillDisplayMap.set(canon, disp || canon);
    }
  }
  const candSkills = [...new Set(rawSkills)];
  const listedSkills = Array.isArray(job.skills) ? job.skills : typeof job.skills === "string" ? job.skills.split(",") : [];
  const listedByName = new Map();
  for (const raw of listedSkills) {
    if (typeof raw !== "string") continue;
    const skill = normalizeSkill(raw);
    if (skill && !listedByName.has(skill)) listedByName.set(skill, raw.trim());
  }
  const explicitJobSkills = [...listedByName.keys()];
  const skillsNotInProfile = explicitJobSkills.filter(skill => !candSkills.includes(skill)).map(skill => listedByName.get(skill));
  const jobReqText = normalize(`${job.title || ""} ${job.requirements || ""} ${job.description || ""}`);

  const matchedSkills = [];
  for (const canon of candSkills) {
    const inExplicit = explicitJobSkills.some((js) => js === canon);
    const inText = hasExactSkillToken(jobReqText, canon);
    if (inExplicit || inText) {
      matchedSkills.push(skillDisplayMap.get(canon) || canon);
    }
  }

  let skillsScore = 0;
  if (candSkills.length > 0 && matchedSkills.length > 0) {
    const jobDenom = explicitJobSkills.length > 0
      ? Math.min(Math.max(explicitJobSkills.length, 2), Math.max(candSkills.length, 3))
      : Math.min(4, candSkills.length);
    const jobCoverage = Math.min(1, matchedSkills.length / Math.max(1, jobDenom));
    const candCoverage = Math.min(1, matchedSkills.length / Math.max(1, candSkills.length));
    const blended = 0.7 * jobCoverage + 0.3 * candCoverage;
    skillsScore = Math.round(blended * MATCH_WEIGHTS.skills);
    if (matchedSkills.length >= 3 && skillsScore < 28) skillsScore = 28;
    matchedReasons.push(`Matching skills: ${matchedSkills.slice(0, 5).join(", ")}`);
  }

  // 3. Experience Compatibility (max 10)
  let experienceScore = 0;
  const candYears = computeCandidateYears(profile);
  const jobExpRaw = normalize(`${job.experienceLevel || ""} ${job.experience || ""}`);
  if (jobExpRaw && !/not specified/.test(jobExpRaw)) {
    if (candYears !== null) {
      if (
        (/\b(fresher|entry|intern|internship|0-1|0 to 1)\b/.test(jobExpRaw) && candYears <= 1.5) ||
        (/\b(junior|1-3|1 to 3|2\+?)\b/.test(jobExpRaw) && candYears >= 0.5 && candYears <= 4) ||
        (/\b(mid|2-5|3-5|2 to 5)\b/.test(jobExpRaw) && candYears >= 1.5 && candYears <= 6) ||
        (/\b(senior|lead|manager|5\+|6\+)\b/.test(jobExpRaw) && candYears >= 4)
      ) {
        experienceScore = MATCH_WEIGHTS.experience;
        matchedReasons.push("Experience: Compatible");
      } else if (candYears >= 1 && /\b(junior|mid|entry)\b/.test(jobExpRaw)) {
        experienceScore = 6;
      }
    } else if (/\b(fresher|entry|intern|internship)\b/.test(jobExpRaw)) {
      // Fresher / student with education & skills but no work history
      experienceScore = 8;
      matchedReasons.push("Entry-level / Fresher compatible");
    }
  } else if (candYears !== null) {
    experienceScore = 4;
  }

  // 4. Location & Workplace Compatibility (max 10)
  let locationScore = 0;
  const jobLocNorm = normalize(`${job.city || ""} ${job.state || ""} ${job.country || ""} ${job.location || ""}`);
  const isJobRemote = Boolean(job.remote) || normalize(job.workMode || "") === "remote";
  const prefLocs = [
    profile.personalInfo?.city,
    profile.personalInfo?.state,
    profile.personalInfo?.location,
    profile.preferredLocation,
    ...(Array.isArray(profile.careerPreferences?.preferredLocations) ? profile.careerPreferences.preferredLocations : []),
    options.userLocation,
  ]
    .map(normalize)
    .filter(Boolean);

  if (isJobRemote) {
    locationScore = 8;
    if (normalize(profile.careerPreferences?.workMode || profile.employmentPreference || "").includes("remote")) {
      locationScore = MATCH_WEIGHTS.location;
      matchedReasons.push("Workplace: Remote match");
    }
  } else if (prefLocs.some((loc) => jobLocNorm.includes(loc) || loc.includes(jobLocNorm))) {
    locationScore = MATCH_WEIGHTS.location;
    const label = job.city || job.state || job.location;
    if (label) matchedReasons.push(`Location: ${label}`);
  } else if (jobLocNorm.includes("gujarat") && prefLocs.some((l) => l.includes("gujarat"))) {
    locationScore = 8;
    matchedReasons.push("Location: Gujarat");
  }

  // 5. Education & Domain Alignment (max 10)
  let educationScore = 0;
  const eduEntries = Array.isArray(profile.education) ? profile.education : [];
  const eduText = normalize(
    eduEntries.flatMap((e) => [e?.degree, e?.degreeName, e?.fieldOfStudy, e?.specialization]).filter(Boolean).join(" ")
  );
  const eduDomainFam = detectRoleFamilies(
    eduText
      .replace(/computer engineering|computer science|computer applications|information technology|\bit\b|\bb\.?tech\b|\bmca\b|\bbca\b/gi, "software engineer")
      .replace(/commerce|b\.?com|m\.?com|chartered|accounting/gi, "accountant")
      .replace(/hotel management|hospitality/gi, "hospitality")
  );
  if (eduEntries.length > 0) {
    if ([...eduDomainFam].some((f) => jobTitleFam.has(f))) {
      educationScore = MATCH_WEIGHTS.education;
      matchedReasons.push("Education & domain aligned");
    } else if (eduText && tokens(eduText).some((t) => jobReqText.includes(t))) {
      educationScore = 6;
    }
  }

  let total = roleScore + skillsScore + experienceScore + locationScore + educationScore;

  // Irrelevance Protection: location/education/generic overlap alone cannot rank an unrelated job high
  if (roleScore === 0 && skillsScore === 0) {
    total = Math.min(total, IRRELEVANCE_CAP);
  }

  total = Math.max(0, Math.min(100, Math.round(total)));
  const tier =
    total >= 85
      ? "strong"
      : total >= 70
        ? "good"
        : total >= RECOMMENDED_THRESHOLD
          ? "potential"
          : "low";

  return {
    matchScore: total,
    matchedSkills,
    skillsNotInProfile,
    matchedReasons,
    scoreBreakdown: {
      role: roleScore,
      skills: skillsScore,
      experience: experienceScore,
      location: locationScore,
      education: educationScore,
    },
    isLimitedInfo: candSkills.length === 0 && candidateTitles.length === 0,
    tier,
  };
}

export function computeJobMatchScore(job, profile) {
  return computeJobMatch(job, profile).matchScore;
}

export function normalizeComparableSalary(job) {
  if (!job) return null;
  const currency = String(job.currency || "").toUpperCase();
  const raw = String(job.salary || "");
  if (/negotiable|undisclosed|not specified|competitive/i.test(raw) && !job.salaryMin && !job.salaryMax) {
    return null;
  }

  // Only compare INR / unspecified-local INR notations reliably without inventing FX rates
  if (currency && !["INR", "₹", "RS"].includes(currency) && !/₹|lpa|inr/i.test(raw)) {
    return null;
  }

  let min = Number(job.salaryMin) || 0;
  let max = Number(job.salaryMax) || 0;

  if (!min && !max && raw) {
    const lpaMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:[-–to]+\s*(\d+(?:\.\d+)?))?\s*lpa/i);
    if (lpaMatch) {
      const a = Number(lpaMatch[1]) * 100000;
      const b = lpaMatch[2] ? Number(lpaMatch[2]) * 100000 : a;
      return Math.round((a + b) / 2);
    }
    const nums = [...raw.replace(/,/g, "").matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    if (nums.length >= 1) {
      min = nums[0];
      max = nums[1] ?? nums[0];
    }
  }

  if (!min && !max) return null;
  let mid = min && max ? (min + max) / 2 : min || max;
  if (/per\s*month|\/\s*mo|monthly/i.test(raw)) {
    mid *= 12;
  } else if (/per\s*hour|\/\s*hr|hourly/i.test(raw)) {
    mid *= DEFAULT_HOURLY_ANNUAL_HOURS;
  } else if (mid > 0 && mid < 100) {
    // e.g. 6-12 stored as LPA numbers
    mid *= 100000;
  }
  return Math.round(mid);
}

function computeQueryRelevance(job, query) {
  const qNorm = normalize(query);
  if (!qNorm) return 0;
  const qTokens = tokens(qNorm);
  if (!qTokens.length) return 0;
  const titleNorm = normalize(job.title || "");
  const bodyNorm = normalize(`${job.title || ""} ${job.company || ""} ${(job.skills || []).join(" ")} ${job.category || ""}`);
  if (titleNorm === qNorm) return 100;
  if (titleNorm.includes(qNorm)) return 90;
  const matched = qTokens.filter((t) => bodyNorm.includes(t)).length;
  return Math.round((matched / qTokens.length) * 85);
}

function getPostedTimestamp(job) {
  const ts = Date.parse(job.postedAt || job.posted || "");
  return Number.isFinite(ts) ? ts : null;
}

export function sortJobs(jobs, sortOption = "best-match", { query = "", profile = null } = {}) {
  const hasProfile = hasMeaningfulProfile(profile);
  const activeSort =
    sortOption === "relevance" && !query?.trim()
      ? hasProfile
        ? "best-match"
        : "newest"
      : sortOption === "best-match" && !hasProfile
        ? "newest"
        : sortOption;

  return [...jobs].sort((a, b) => {
    const scoreA = a.match?.matchScore ?? a.matchScore ?? null;
    const scoreB = b.match?.matchScore ?? b.matchScore ?? null;
    const dateA = getPostedTimestamp(a);
    const dateB = getPostedTimestamp(b);
    const idCmp = String(a.id || "").localeCompare(String(b.id || ""));

    if (activeSort === "best-match" || activeSort === "recommended") {
      if ((scoreB ?? -1) !== (scoreA ?? -1)) return (scoreB ?? -1) - (scoreA ?? -1);
      if ((dateB ?? -1) !== (dateA ?? -1)) return (dateB ?? -1) - (dateA ?? -1);
      return idCmp;
    }

    if (activeSort === "relevance") {
      const qA = computeQueryRelevance(a, query);
      const qB = computeQueryRelevance(b, query);
      const blendA = RELEVANCE_BLEND.query * qA + RELEVANCE_BLEND.profile * (scoreA ?? 0);
      const blendB = RELEVANCE_BLEND.query * qB + RELEVANCE_BLEND.profile * (scoreB ?? 0);
      if (blendB !== blendA) return blendB - blendA;
      if ((dateB ?? -1) !== (dateA ?? -1)) return (dateB ?? -1) - (dateA ?? -1);
      return idCmp;
    }

    if (activeSort === "salary-desc" || activeSort === "salary") {
      const salA = normalizeComparableSalary(a);
      const salB = normalizeComparableSalary(b);
      if (salA === null && salB === null) return (dateB ?? -1) - (dateA ?? -1) || idCmp;
      if (salA === null) return 1;
      if (salB === null) return -1;
      if (salB !== salA) return salB - salA;
      return (dateB ?? -1) - (dateA ?? -1) || idCmp;
    }

    if (activeSort === "salary-asc") {
      const salA = normalizeComparableSalary(a);
      const salB = normalizeComparableSalary(b);
      if (salA === null && salB === null) return (dateB ?? -1) - (dateA ?? -1) || idCmp;
      if (salA === null) return 1;
      if (salB === null) return -1;
      if (salA !== salB) return salA - salB;
      return (dateB ?? -1) - (dateA ?? -1) || idCmp;
    }

    // newest
    if ((dateB ?? -1) !== (dateA ?? -1)) return (dateB ?? -1) - (dateA ?? -1);
    return idCmp;
  });
}
