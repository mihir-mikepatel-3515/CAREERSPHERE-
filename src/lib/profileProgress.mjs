function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasRequiredRecordFields(record, fields) {
  if (!record || record.isDeleted || typeof record !== "object" || Array.isArray(record)) {
    return false;
  }

  return fields.every((field) => hasText(record[field]));
}

function hasAnyMeaningfulRecord(records) {
  if (!Array.isArray(records)) return false;

  return records.some((record) => {
    if (typeof record === "string") {
      return hasText(record);
    }

    if (!record || record.isDeleted || typeof record !== "object" || Array.isArray(record)) {
      return false;
    }

    return Object.entries(record).some(([key, value]) => {
      if (["id", "createdAt", "updatedAt"].includes(key)) {
        return false;
      }

      if (typeof value === "string") {
        return hasText(value);
      }

      if (Array.isArray(value)) {
        return value.some((item) => hasText(item));
      }

      return false;
    });
  });
}

function getValidTechnicalSkills(profile) {
  const technicalSkills =
    Array.isArray(profile?.technicalSkills) &&
    profile.technicalSkills.length > 0
      ? profile.technicalSkills
      : Array.isArray(profile?.skills)
        ? profile.skills
        : [];

  const skillNames = technicalSkills
    .map((skill) => {
      if (typeof skill === "string") return skill.trim();

      if (skill && !skill.isDeleted && typeof skill === "object") {
        return typeof skill.skillName === "string"
          ? skill.skillName.trim()
          : "";
      }

      return "";
    })
    .filter(Boolean);

  return [...new Set(skillNames.map((skill) => skill.toLowerCase()))];
}

function getProfileCompletionChecks(profile) {
  const info = profile?.personalInfo || {};
  const socialLinks = profile?.socialLinks || {};

  const headline = hasText(profile?.professionalHeadline)
    ? profile.professionalHeadline
    : info.headline || "";

  const technicalSkills = getValidTechnicalSkills(profile);

  return [
    {
      id: "personal-information",
      label: "Personal Information",
      weight: 15,
      complete:
        hasText(info.fullName) &&
        hasText(info.email) &&
        hasText(info.mobile) &&
        (hasText(info.location) || hasText(info.city)),
    },
    {
      id: "professional-headline",
      label: "Professional Headline",
      weight: 10,
      complete: hasText(headline),
    },
    {
      id: "professional-summary",
      label: "Professional Summary",
      weight: 10,
      complete: hasText(profile?.professionalSummary),
    },
    {
      id: "work-experience",
      label: "Work Experience",
      weight: 15,
      complete:
        Array.isArray(profile?.workExperience) &&
        profile.workExperience.some((record) =>
          hasRequiredRecordFields(record, ["company", "jobTitle"])
        ),
    },
    {
      id: "education",
      label: "Education",
      weight: 15,
      complete:
        Array.isArray(profile?.education) &&
        profile.education.some((record) =>
          hasRequiredRecordFields(record, ["degree", "institution"])
        ),
    },
    {
      id: "technical-skills",
      label: "Technical Skills",
      weight: 10,
      complete: technicalSkills.length >= 3,
    },
    {
      id: "projects",
      label: "Projects",
      weight: 10,
      complete:
        Array.isArray(profile?.projects) &&
        profile.projects.some((record) =>
          hasRequiredRecordFields(record, ["projectName", "description"])
        ),
    },
    {
      id: "certifications",
      label: "Certifications",
      weight: 5,
      complete: hasAnyMeaningfulRecord(profile?.certifications),
    },
    {
      id: "languages",
      label: "Languages",
      weight: 5,
      complete: hasAnyMeaningfulRecord(profile?.languages),
    },
    {
      id: "online-presence",
      label: "Online Presence",
      weight: 5,
      complete:
        hasText(socialLinks.linkedin) ||
        hasText(socialLinks.github) ||
        hasText(socialLinks.website) ||
        hasAnyMeaningfulRecord(profile?.portfolioLinks),
    },
  ];
}







export function profileProgress(profile) {
  const safeProfile = profile || {};
  const sections = getProfileCompletionChecks(safeProfile);

  const completedWeight = sections.reduce(
    (total, section) =>
      total + (section.complete ? section.weight : 0),
    0
  );

  const completedSections = sections.filter(
    (section) => section.complete
  );

  const incompleteSections = sections.filter(
    (section) => !section.complete
  );

  const percentage = Math.min(100, completedWeight);
  const thresholds = getUnlockThresholds();

  return {
    percentage,
    completedCount: completedSections.length,
    totalCount: sections.length,
    completedSections,
    incompleteSections,
    sections,

    resumeUnlocked: percentage >= thresholds.resume,
    portfolioUnlocked: percentage >= thresholds.portfolio,
  };
}

export function computeProfileCompletion(profile) {
  return profileProgress(profile);
}

export const PROFILE_UNLOCK_THRESHOLD = 20;

export function getUnlockThresholds() {
  return {
    resume: PROFILE_UNLOCK_THRESHOLD,
    coverLetter: PROFILE_UNLOCK_THRESHOLD,
    portfolio: PROFILE_UNLOCK_THRESHOLD,
    jobs: PROFILE_UNLOCK_THRESHOLD,
    applications: PROFILE_UNLOCK_THRESHOLD,
  };
}
