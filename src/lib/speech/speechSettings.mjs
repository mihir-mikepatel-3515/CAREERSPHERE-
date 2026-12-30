export const SPEECH_MODULES = [
  {
    id: "dashboard",
    label: "Candidate Dashboard",
    description: "AI composer on the main candidate dashboard.",
    fields: [
      { id: "composer", label: "Tell us about yourself composer" },
    ],
  },
  {
    id: "contact",
    label: "Public Contact Form",
    description: "Contact page and landing page inquiry form.",
    fields: [
      { id: "fullName", label: "Full Name" },
      { id: "message", label: "Message" },
    ],
  },
  {
    id: "aiAssistants",
    label: "AI Assistants & Onboarding",
    description: "AI profile extraction, chat, interview practice, and onboarding.",
    fields: [
      { id: "aiProfileAssistant", label: "AI Profile Assistant" },
      { id: "aiChat", label: "Career AI Chat" },
      { id: "interview", label: "Interview Practice Answer" },
      { id: "onboarding", label: "Onboarding Intro & Target Role" },
    ],
  },
  {
    id: "builders",
    label: "Document Builders",
    description: "Resume, Cover Letter, CV, ATS Checker, and Studio tools.",
    fields: [
      { id: "resume", label: "Resume Builder Job Target & Details" },
      { id: "coverLetter", label: "Cover Letter Editor" },
      { id: "cv", label: "Tailored CV Summary" },
      { id: "ats", label: "ATS Checker Fields" },
      { id: "studioTools", label: "Studio Target Job Description" },
    ],
  },
  {
    id: "profile",
    label: "Master Profile",
    description: "Candidate manual profile editor sections.",
    fields: [
      { id: "personalInfo", label: "Personal Information (Name & Location)" },
      { id: "headline", label: "Professional Headline" },
      { id: "summary", label: "Professional Summary" },
      { id: "workExperience", label: "Work Experience" },
      { id: "education", label: "Education" },
      { id: "projects", label: "Projects" },
      { id: "certifications", label: "Certifications & Licenses" },
      { id: "leadership", label: "Management & Leadership" },
      { id: "additional", label: "Additional Profile Sections" },
    ],
  },
  {
    id: "portfolio",
    label: "Online Portfolio",
    description: "Portfolio biography, custom content, and project details.",
    fields: [
      { id: "editor", label: "Portfolio Bio & Custom Content" },
      { id: "projects", label: "Portfolio Project Details" },
    ],
  },
  {
    id: "jobs",
    label: "Jobs & Applications",
    description: "Job tailoring, job import, and application tracking notes.",
    fields: [
      { id: "jobTailoring", label: "Job-Specific Cover Letter" },
      { id: "importJob", label: "Import Job Description" },
      { id: "applications", label: "Application Notes" },
    ],
  },
  {
    id: "shared",
    label: "General Text Inputs",
    description: "Other reusable text inputs across CareerSphere.",
    fields: [
      { id: "general", label: "Reusable Input Components" },
    ],
  },
];

export function fieldKey(moduleId, fieldId) {
  return `${moduleId}.${fieldId}`;
}

export function buildDefaultSpeechSettings(enabled = true) {
  const modules = {};
  const fields = {};
  for (const mod of SPEECH_MODULES) {
    modules[mod.id] = Boolean(enabled);
    for (const field of mod.fields) {
      fields[fieldKey(mod.id, field.id)] = Boolean(enabled);
    }
  }
  return {
    enabled: Boolean(enabled),
    modules,
    fields,
  };
}

export const DEFAULT_SPEECH_SETTINGS = buildDefaultSpeechSettings(true);

export function normalizeSpeechSettings(raw) {
  const base = buildDefaultSpeechSettings(true);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return base;
  }

  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : true;
  const modules = { ...base.modules };
  const fields = { ...base.fields };

  if (raw.modules && typeof raw.modules === "object" && !Array.isArray(raw.modules)) {
    for (const mod of SPEECH_MODULES) {
      if (typeof raw.modules[mod.id] === "boolean") {
        modules[mod.id] = raw.modules[mod.id];
      }
    }
  }

  if (raw.fields && typeof raw.fields === "object" && !Array.isArray(raw.fields)) {
    for (const mod of SPEECH_MODULES) {
      for (const field of mod.fields) {
        const key = fieldKey(mod.id, field.id);
        if (typeof raw.fields[key] === "boolean") {
          fields[key] = raw.fields[key];
        }
      }
    }
  }

  return { enabled, modules, fields };
}

export function isVoiceInputEnabled(settings, { moduleId, fieldId } = {}) {
  const current = normalizeSpeechSettings(settings);
  if (!current.enabled) return false;
  if (moduleId && Object.prototype.hasOwnProperty.call(current.modules, moduleId)) {
    if (!current.modules[moduleId]) return false;
  }
  if (moduleId && fieldId) {
    const key = fieldKey(moduleId, fieldId);
    if (Object.prototype.hasOwnProperty.call(current.fields, key)) {
      if (!current.fields[key]) return false;
    }
  }
  return true;
}

export function countEnabledSpeechFields(settings) {
  const current = normalizeSpeechSettings(settings);
  let total = 0;
  let active = 0;
  for (const mod of SPEECH_MODULES) {
    for (const field of mod.fields) {
      total += 1;
      if (isVoiceInputEnabled(current, { moduleId: mod.id, fieldId: field.id })) {
        active += 1;
      }
    }
  }
  return { active, total };
}

/**
 * Automatically maps the active route + aria-label of a VoiceInput to the
 * matching canonical module/field toggle when explicit props are omitted.
 */
export function inferSpeechTarget(pathname = "", ariaLabel = "") {
  const path = String(pathname || "").toLowerCase();
  const label = String(ariaLabel || "").toLowerCase();

  if (path.includes("/candidate/dashboard")) {
    if (label.includes("career information") && !label.includes("voice input for career")) {
      return { moduleId: "dashboard", fieldId: "composer" };
    }
    if (label.includes("target job role") || label.includes("career intro")) {
      return { moduleId: "aiAssistants", fieldId: "onboarding" };
    }
    return { moduleId: "dashboard", fieldId: "composer" };
  }

  if (path === "/" || path.startsWith("/contact")) {
    if (label.includes("message")) return { moduleId: "contact", fieldId: "message" };
    return { moduleId: "contact", fieldId: "fullName" };
  }

  if (path.includes("/candidate/ai-chat")) {
    return { moduleId: "aiAssistants", fieldId: "aiChat" };
  }
  if (path.includes("/candidate/interview")) {
    return { moduleId: "aiAssistants", fieldId: "interview" };
  }

  if (path.includes("/candidate/cover-letters")) {
    return { moduleId: "builders", fieldId: "coverLetter" };
  }
  if (path.includes("/candidate/cv")) {
    return { moduleId: "builders", fieldId: "cv" };
  }
  if (path.includes("/candidate/ats")) {
    return { moduleId: "builders", fieldId: "ats" };
  }
  if (path.includes("/candidate/resume")) {
    if (label.includes("target job description")) {
      return { moduleId: "builders", fieldId: "studioTools" };
    }
    return { moduleId: "builders", fieldId: "resume" };
  }

  if (path.includes("/candidate/portfolio")) {
    if (label.includes("portfolio biography") || label.includes("custom portfolio")) {
      return { moduleId: "portfolio", fieldId: "editor" };
    }
    return { moduleId: "portfolio", fieldId: "projects" };
  }

  if (path.includes("/candidate/applications")) {
    return { moduleId: "jobs", fieldId: "applications" };
  }
  if (path.includes("/candidate/jobs") || path.startsWith("/jobs")) {
    if (label.includes("imported job description")) {
      return { moduleId: "jobs", fieldId: "importJob" };
    }
    return { moduleId: "jobs", fieldId: "jobTailoring" };
  }

  if (path.includes("/candidate/profile")) {
    if (label.includes("career information")) return { moduleId: "aiAssistants", fieldId: "aiProfileAssistant" };
    if (label.includes("full name") || label.includes("location")) return { moduleId: "profile", fieldId: "personalInfo" };
    if (label.includes("headline")) return { moduleId: "profile", fieldId: "headline" };
    if (label.includes("summary")) return { moduleId: "profile", fieldId: "summary" };
    if (label.includes("responsibilities") || label.includes("technologies")) return { moduleId: "profile", fieldId: "workExperience" };
    if (label.includes("education") || label.includes("academic")) return { moduleId: "profile", fieldId: "education" };
    if (label.includes("project")) return { moduleId: "profile", fieldId: "projects" };
    if (label.includes("certificate") || label.includes("credential") || label.includes("skills covered")) return { moduleId: "profile", fieldId: "certifications" };
    if (label.includes("leadership") || label.includes("mentoring") || label.includes("budget") || label.includes("decision")) return { moduleId: "profile", fieldId: "leadership" };
    return { moduleId: "profile", fieldId: "additional" };
  }

  return { moduleId: "shared", fieldId: "general" };
}
