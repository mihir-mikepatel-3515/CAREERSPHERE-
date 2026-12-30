export const SPEECH_SECTIONS = [
  "Public / Contact",
  "Onboarding",
  "Dashboard",
  "AI Assistants",
  "Resume Builder",
  "Cover Letters",
  "Master Profile",
  "Portfolio",
  "Jobs / Other",
];

export const EXCLUDED_SPEECH_PREFIXES = [
  "/document-print",
  "/p/",
  "/portfolio/",
  "/resume/",
];

export const SPEECH_FIELD_REGISTRY = [
  { fieldKey: "contact.fullName", section: "Public / Contact", route: "/#contact & /contact", label: "Full Name", isLongText: false, limit: "100 chars", defaultEnabled: false },
  { fieldKey: "contact.message", section: "Public / Contact", route: "/#contact & /contact", label: "Message", isLongText: true, limit: "4,000 chars", defaultEnabled: true },

  { fieldKey: "onboarding.targetRole", section: "Onboarding", route: "/candidate/dashboard (Step 1)", label: "Target job role", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "onboarding.aboutYourself", section: "Onboarding", route: "/candidate/dashboard (Step 4)", label: "Tell us about yourself", isLongText: true, limit: "", defaultEnabled: true },

  { fieldKey: "dashboard.profileComposer", section: "Dashboard", route: "/candidate/dashboard", label: "Update your information composer", isLongText: true, limit: "5,000 words", defaultEnabled: true },

  { fieldKey: "ai.profileAssistant", section: "AI Assistants", route: "/candidate/profile", label: "AI Profile Assistant career description", isLongText: true, limit: "15,000 chars", defaultEnabled: true },
  { fieldKey: "ai.chat", section: "AI Assistants", route: "/candidate/ai-chat", label: "Message AI Coach", isLongText: true, limit: "6,000 chars", defaultEnabled: true },
  { fieldKey: "ai.interviewAnswer", section: "AI Assistants", route: "/candidate/interview", label: "Interview practice answer (STAR)", isLongText: true, limit: "", defaultEnabled: true },

  { fieldKey: "resume.targetTitle", section: "Resume Builder", route: "/candidate/resume", label: "Target Job Title", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "resume.targetCompany", section: "Resume Builder", route: "/candidate/resume", label: "Company Name", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "resume.targetDescription", section: "Resume Builder", route: "/candidate/resume", label: "Job Description / Required Skills", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "resume.studioTargetJob", section: "Resume Builder", route: "/candidate/resume (Studio)", label: "Studio target job description", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "cv.summary", section: "Resume Builder", route: "/candidate/cv", label: "Tailored CV summary", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "ats.resumeText", section: "Resume Builder", route: "/candidate/ats", label: "ATS resume text", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "ats.targetTitle", section: "Resume Builder", route: "/candidate/ats", label: "ATS target job title", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "ats.targetDescription", section: "Resume Builder", route: "/candidate/ats", label: "ATS target job description", isLongText: true, limit: "", defaultEnabled: true },

  { fieldKey: "coverLetter.opening", section: "Cover Letters", route: "/candidate/cover-letters", label: "Opening paragraph", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "coverLetter.body", section: "Cover Letters", route: "/candidate/cover-letters", label: "Main body", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "coverLetter.closing", section: "Cover Letters", route: "/candidate/cover-letters", label: "Closing paragraph", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "coverLetter.signOff", section: "Cover Letters", route: "/candidate/cover-letters", label: "Sign-off", isLongText: false, limit: "", defaultEnabled: false },

  { fieldKey: "profile.fullName", section: "Master Profile", route: "/candidate/profile", label: "Full Name", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "profile.location", section: "Master Profile", route: "/candidate/profile", label: "Current Location", isLongText: false, limit: "", defaultEnabled: false },
  { fieldKey: "profile.headline", section: "Master Profile", route: "/candidate/profile", label: "Professional Headline", isLongText: false, limit: "120 chars", defaultEnabled: false },
  { fieldKey: "profile.summary", section: "Master Profile", route: "/candidate/profile", label: "Professional Summary", isLongText: true, limit: "2,000 chars", defaultEnabled: true },
  { fieldKey: "profile.workExperience", section: "Master Profile", route: "/candidate/profile", label: "Work Experience descriptions & tools", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "profile.education", section: "Master Profile", route: "/candidate/profile", label: "Education description & achievements", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "profile.projects", section: "Master Profile", route: "/candidate/profile", label: "Projects descriptions & details", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "profile.certifications", section: "Master Profile", route: "/candidate/profile", label: "Certifications descriptions & notes", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "profile.leadership", section: "Master Profile", route: "/candidate/profile", label: "Management & Leadership details", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "profile.additional", section: "Master Profile", route: "/candidate/profile", label: "Additional Profile sections", isLongText: true, limit: "", defaultEnabled: true },

  { fieldKey: "portfolio.about", section: "Portfolio", route: "/candidate/portfolio", label: "About me override", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "portfolio.extraBody", section: "Portfolio", route: "/candidate/portfolio", label: "Custom portfolio content", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "portfolio.projects", section: "Portfolio", route: "/candidate/portfolio", label: "Portfolio project details", isLongText: true, limit: "", defaultEnabled: true },

  { fieldKey: "jobs.coverLetter", section: "Jobs / Other", route: "/candidate/jobs", label: "Job-specific cover letter", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "jobs.importDescription", section: "Jobs / Other", route: "/candidate/jobs", label: "Imported job description", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "jobs.applicationNotes", section: "Jobs / Other", route: "/candidate/applications", label: "Application notes & follow-up", isLongText: true, limit: "", defaultEnabled: true },
  { fieldKey: "shared.general", section: "Jobs / Other", route: "Reusable Input component", label: "Shared text inputs & textareas", isLongText: true, limit: "", defaultEnabled: true },
];

export function buildDefaultSpeechToText() {
  const fields = {};
  for (const entry of SPEECH_FIELD_REGISTRY) {
    fields[entry.fieldKey] = { enabled: entry.defaultEnabled };
  }
  return {
    globalEnabled: true,
    autoEnableLongText: true,
    fields,
  };
}

export const DEFAULT_SPEECH_TO_TEXT = buildDefaultSpeechToText();

export function normalizeSpeechToText(raw) {
  const base = buildDefaultSpeechToText();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return base;
  }
  const globalEnabled = typeof raw.globalEnabled === "boolean" ? raw.globalEnabled : base.globalEnabled;
  const autoEnableLongText =
    typeof raw.autoEnableLongText === "boolean" ? raw.autoEnableLongText : base.autoEnableLongText;
  const fields = { ...base.fields };
  if (raw.fields && typeof raw.fields === "object" && !Array.isArray(raw.fields)) {
    for (const [key, value] of Object.entries(raw.fields)) {
      if (!Object.prototype.hasOwnProperty.call(fields, key)) continue;
      if (value && typeof value === "object" && typeof value.enabled === "boolean") {
        fields[key] = { enabled: value.enabled };
      } else if (typeof value === "boolean") {
        fields[key] = { enabled: value };
      }
    }
  }
  return { globalEnabled, autoEnableLongText, fields };
}

/**
 * Pure single-source-of-truth resolver used by every mic button site-wide.
 */
export function isSpeechToTextEnabled(config, fieldKey, { isLongText = false } = {}) {
  const resolved = config && typeof config === "object" ? config : DEFAULT_SPEECH_TO_TEXT;
  if (resolved.globalEnabled === false) return false;
  const entry = fieldKey ? resolved.fields?.[fieldKey] : undefined;
  if (entry && typeof entry.enabled === "boolean") {
    return entry.enabled;
  }
  return Boolean(isLongText && resolved.autoEnableLongText !== false);
}

export function isExcludedSpeechRoute(pathname = "") {
  const path = String(pathname || "").toLowerCase();
  return EXCLUDED_SPEECH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function countSpeechEnabled(config) {
  const normalized = normalizeSpeechToText(config);
  let enabled = 0;
  for (const entry of SPEECH_FIELD_REGISTRY) {
    if (isSpeechToTextEnabled(normalized, entry.fieldKey, { isLongText: entry.isLongText })) {
      enabled += 1;
    }
  }
  return { enabled, total: SPEECH_FIELD_REGISTRY.length };
}

export function inferSpeechFieldKey(pathname = "", ariaLabel = "", isLongText = false) {
  const path = String(pathname || "").toLowerCase();
  const label = String(ariaLabel || "").toLowerCase();

  if (path.includes("/candidate/dashboard")) {
    if (label.includes("target job role")) return "onboarding.targetRole";
    if (label.includes("career intro")) return "onboarding.aboutYourself";
    return "dashboard.profileComposer";
  }
  if (path === "/" || path.startsWith("/contact")) {
    if (label.includes("message") || isLongText) return "contact.message";
    return "contact.fullName";
  }
  if (path.includes("/candidate/ai-chat")) return "ai.chat";
  if (path.includes("/candidate/interview")) return "ai.interviewAnswer";
  if (path.includes("/candidate/cover-letters")) {
    if (label.includes("opening")) return "coverLetter.opening";
    if (label.includes("closing")) return "coverLetter.closing";
    if (label.includes("sign-off")) return "coverLetter.signOff";
    return "coverLetter.body";
  }
  if (path.includes("/candidate/cv")) return "cv.summary";
  if (path.includes("/candidate/ats")) {
    if (label.includes("title")) return "ats.targetTitle";
    if (label.includes("description")) return "ats.targetDescription";
    return "ats.resumeText";
  }
  if (path.includes("/candidate/resume")) {
    if (label.includes("target job description")) return "resume.studioTargetJob";
    if (label.includes("company")) return "resume.targetCompany";
    if (label.includes("title")) return "resume.targetTitle";
    return "resume.targetDescription";
  }
  if (path.includes("/candidate/portfolio")) {
    if (label.includes("biography")) return "portfolio.about";
    if (label.includes("custom portfolio")) return "portfolio.extraBody";
    return "portfolio.projects";
  }
  if (path.includes("/candidate/applications")) return "jobs.applicationNotes";
  if (path.includes("/candidate/jobs") || path.startsWith("/jobs")) {
    if (label.includes("imported job description")) return "jobs.importDescription";
    return "jobs.coverLetter";
  }
  if (path.includes("/candidate/profile")) {
    if (label.includes("career information")) return "ai.profileAssistant";
    if (label.includes("full name")) return "profile.fullName";
    if (label.includes("location")) return "profile.location";
    if (label.includes("headline")) return "profile.headline";
    if (label.includes("summary")) return "profile.summary";
    if (label.includes("responsibilities") || label.includes("technologies")) return "profile.workExperience";
    if (label.includes("education") || label.includes("academic")) return "profile.education";
    if (label.includes("project")) return "profile.projects";
    if (label.includes("certificate") || label.includes("credential") || label.includes("skills covered")) return "profile.certifications";
    if (label.includes("leadership") || label.includes("mentoring") || label.includes("budget") || label.includes("decision")) return "profile.leadership";
    return "profile.additional";
  }
  return "shared.general";
}
