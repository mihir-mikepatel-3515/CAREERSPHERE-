// Pure frontend helper for tailoring an independent resume version to a specific job
// Strictly grounded in approved Master Profile data — never invents facts.

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "will", "are",
  "have", "has", "was", "were", "can", "able", "about", "into", "over", "more",
  "than", "such", "other", "all", "any", "but", "not", "you", "our", "who",
  "what", "when", "where", "how", "why", "work", "working", "role", "position",
  "team", "teams", "company", "experience", "years", "year", "strong", "good",
  "excellent", "skills", "skill", "required", "preferred", "including", "using",
  "responsibilities", "requirements", "qualifications", "candidate", "ability",
  "must", "should", "plus", "highly", "looking", "join", "help", "make", "build",
  "support", "ensure", "across", "within", "related", "equivalent", "degree",
  "bachelor", "master", "full", "time", "part", "remote", "hybrid", "onsite",
]);

const KNOWN_MULTI_KEYWORDS = [
  "project management",
  "product management",
  "customer service",
  "data analysis",
  "data analytics",
  "machine learning",
  "artificial intelligence",
  "digital marketing",
  "social media",
  "supply chain",
  "quality assurance",
  "software engineering",
  "web development",
  "full stack",
  "front end",
  "back end",
  "ui/ux",
  "user experience",
  "public speaking",
  "team leadership",
  "cross-functional",
  "problem solving",
  "stakeholder management",
  "business development",
  "account management",
  "financial analysis",
  "patient care",
  "food safety",
  "hospitality management",
  "inventory management",
  "react",
  "next.js",
  "typescript",
  "javascript",
  "python",
  "sql",
  "node.js",
  "aws",
  "docker",
  "excel",
  "tableau",
  "power bi",
  "figma",
  "salesforce",
  "agile",
  "scrum",
  "communication",
  "leadership",
];

function getText(value) {
  return typeof value === "string" ? value.trim() : String(value || "").trim();
}

function getProfileSkillNames(profile) {
  const technical = Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [];
  const soft = Array.isArray(profile?.softSkills) ? profile.softSkills : [];
  const seen = new Set();

  return [...technical, ...soft]
    .map((item) =>
      typeof item === "string"
        ? item.trim()
        : getText(item?.skillName || item?.name || item?.skill || item?.title)
    )
    .filter((name) => {
      if (!name) return false;
      const lower = name.toLowerCase();
      if (seen.has(lower)) return false;
      seen.add(lower);
      return true;
    });
}

function buildProfileCorpus(profile) {
  const parts = [
    profile?.professionalHeadline,
    profile?.professionalSummary,
    ...getProfileSkillNames(profile),
  ];

  const experiences = Array.isArray(profile?.workExperience) ? profile.workExperience : [];
  for (const exp of experiences) {
    parts.push(
      exp?.jobTitle,
      exp?.company,
      exp?.description,
      Array.isArray(exp?.responsibilities) ? exp.responsibilities.join(" ") : exp?.responsibilities,
      Array.isArray(exp?.achievements) ? exp.achievements.join(" ") : exp?.achievements,
      exp?.technologies
    );
  }

  const projects = Array.isArray(profile?.projects) ? profile.projects : [];
  for (const proj of projects) {
    parts.push(proj?.projectName, proj?.role, proj?.technologies, proj?.description);
  }

  const certs = Array.isArray(profile?.certifications) ? profile.certifications : [];
  for (const cert of certs) {
    parts.push(cert?.certificateName, cert?.issuingOrganization);
  }

  return parts.filter(Boolean).join(" ").toLowerCase();
}

export function extractJobKeywords({ title = "", description = "", skillsList = [] }) {
  const combined = `${title} ${description}`.toLowerCase();
  const found = [];
  const seen = new Set();

  const addKeyword = (word) => {
    const clean = getText(word);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push(clean);
  };

  // Explicit job skill chips take top priority
  if (Array.isArray(skillsList)) {
    skillsList.forEach(addKeyword);
  }

  // Known industry phrases / tools in title & description
  for (const phrase of KNOWN_MULTI_KEYWORDS) {
    if (combined.includes(phrase)) {
      addKeyword(
        phrase
          .split(" ")
          .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
          .join(" ")
      );
    }
  }

  // Meaningful single-word tokens from job title and description
  const tokens = combined
    .replace(/[^a-z0-9+#./\-\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[./\-]+|[./\-]+$/g, ""))
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  const counts = new Map();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  const titleTokens = new Set(
    title
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
  );

  const ranked = [...counts.entries()]
    .filter(([word, count]) => titleTokens.has(word) || count >= 2)
    .sort((a, b) => {
      const aScore = (titleTokens.has(a[0]) ? 5 : 0) + a[1];
      const bScore = (titleTokens.has(b[0]) ? 5 : 0) + b[1];
      return bScore - aScore;
    })
    .slice(0, 14);

  for (const [word] of ranked) {
    if (found.length >= 18) break;
    addKeyword(word[0].toUpperCase() + word.slice(1));
  }

  return found;
}

export function recommendTemplateForJob(jobTitle = "", description = "") {
  const text = `${jobTitle} ${description}`.toLowerCase();

  if (/\b(data|analyst|analytics|bi|machine learning|scientist)\b/.test(text)) return "enhancv-sky-sidebar-left";
  if (/\b(software|developer|frontend|backend|fullstack|engineer|devops|cloud|it)\b/.test(text)) {
    return "enhancv-google-tech-bar";
  }
  if (/\b(hospitality|hotel|chef|restaurant|guest|tourism|culinary)\b/.test(text)) {
    return "enhancv-frame-box";
  }
  if (/\b(sales|account executive|business development|marketing|growth)\b/.test(text)) {
    return "enhancv-modern-cyan-banner";
  }
  if (/\b(nurse|medical|doctor|clinic|healthcare|pharmacy|patient)\b/.test(text)) {
    return "enhancv-navy-top-banner";
  }
  if (/\b(director|vp|chief|head of|executive|principal|senior manager)\b/.test(text)) {
    return "enhancv-executive-navy-sidebar";
  }
  if (/\b(design|creative|brand|ui|ux|media|content)\b/.test(text)) {
    return "enhancv-slate-sidebar-right";
  }
  if (/\b(research|academic|professor|lecturer|phd|fellow)\b/.test(text)) {
    return "enhancv-double-rule-serif";
  }
  if (/\b(intern|graduate|fresher|entry|junior|trainee)\b/.test(text)) {
    return "enhancv-google-college-stripe";
  }
  return "enhancv-classic-slate";
}

export function analyzeJobForProfile(jobInput = {}, profile = {}) {
  const title = getText(jobInput.title);
  const company = getText(jobInput.company);
  const description = getText(jobInput.description);
  const skillsList = Array.isArray(jobInput.skillsList) ? jobInput.skillsList : [];

  const profileSkills = getProfileSkillNames(profile);
  const corpus = buildProfileCorpus(profile);
  const jobKeywords = extractJobKeywords({ title, description, skillsList });

  const matchedKeywords = [];
  const missingKeywords = [];

  for (const kw of jobKeywords) {
    if (corpus.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  // Order candidate's verified skills so job-relevant skills appear first
  const jobText = `${title} ${description} ${skillsList.join(" ")}`.toLowerCase();
  const prioritizedSkills = [...profileSkills].sort((a, b) => {
    const aMatch = jobText.includes(a.toLowerCase()) ? 1 : 0;
    const bMatch = jobText.includes(b.toLowerCase()) ? 1 : 0;
    return bMatch - aMatch;
  });

  // Identify matching work experience IDs without hiding all records unless user wants
  const experiences = Array.isArray(profile?.workExperience) ? profile.workExperience : [];
  const relevantExperienceIds = experiences
    .filter((exp) => {
      const expText = `${exp?.jobTitle || ""} ${exp?.description || ""} ${exp?.technologies || ""}`.toLowerCase();
      return matchedKeywords.some((kw) => expText.includes(kw.toLowerCase()));
    })
    .map((exp) => exp.id)
    .filter(Boolean);

  const matchScore =
    jobKeywords.length > 0
      ? Math.round((matchedKeywords.length / jobKeywords.length) * 100)
      : profileSkills.length > 0
      ? 75
      : 0;

  const baseSummary = getText(profile?.professionalSummary);
  const baseHeadline = getText(
    profile?.professionalHeadline || profile?.personalInfo?.headline
  );

  // Build an editable summary strictly grounded in verified Master Profile data
  let suggestedSummary = baseSummary;
  if (title && matchedKeywords.length > 0) {
    const highlighted = matchedKeywords.slice(0, 5).join(", ");
    if (baseSummary) {
      suggestedSummary = `${baseSummary} Targeting ${title}${company ? ` at ${company}` : ""} with verified strengths in ${highlighted}.`;
    } else {
      suggestedSummary = `Candidate applying for ${title}${company ? ` at ${company}` : ""} bringing verified experience in ${highlighted}.`;
    }
  } else if (title && baseSummary) {
    suggestedSummary = `${baseSummary} Focused on contributing as a ${title}${company ? ` at ${company}` : ""}.`;
  }

  return {
    title,
    company,
    description,
    jobKeywords,
    matchedKeywords,
    missingKeywords,
    prioritizedSkills,
    relevantExperienceIds,
    matchScore,
    recommendedTemplateId: recommendTemplateForJob(title, description),
    suggestedHeadline: title || baseHeadline,
    suggestedSummary,
  };
}
