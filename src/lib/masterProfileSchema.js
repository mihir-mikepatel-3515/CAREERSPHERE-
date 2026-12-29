
export const MASTER_PROFILE_ARRAY_SECTIONS = [
  "workExperience",
  "education",
  "internshipsTraining",
  "careerGapsTransitions",
  "technicalSkills",
  "softSkills",
  "industryExperience",
  "managementLeadership",
  "projects",
  "certifications",
  "achievements",
  "measurableAchievements",
  "publicationsResearch",
  "volunteerExperience",
  "languages",
  "professionalMemberships",
  "portfolioLinks",
  "additionalInformation",
  "references",
  "customResumeSections",
  "supportingDocuments",
];

export const MASTER_PROFILE_OBJECT_SECTIONS = [
  "personalInfo",
  "careerPreferences",
  "socialLinks",
];

export const MASTER_PROFILE_TEXT_SECTIONS = [
  "professionalHeadline",
  "professionalSummary",
];

export const createEmptyMasterProfile = () => ({
  id: null,

  // Category 1: Personal Information
  personalInfo: {
    fullName: "",
    email: "",
    mobile: "",
    location: "",
    city: "",
    state: "",
    postalCode: "",
    countryCode: "",
    portfolio: "",
    country: "",
    nationality: "",
    address: "",
    headline: "",
    dateOfBirth: "",
    gender: "",
    profilePhoto: "",
  },

  // Category 2: Professional Headline
  professionalHeadline: "",

  // Category 3: Professional Summary
  professionalSummary: "",

  // Category 4: Work Experience
  workExperience: [],

  // Category 5: Education
  education: [],

  // Category 6: Technical Skills
  technicalSkills: [],

  // Category 7: Soft Skills
  softSkills: [],

  // Category 8: Projects
  projects: [],

  // Category 9: Certifications and Licenses
  certifications: [],

  // Category 10: Languages
  languages: [],

  // Category 11: Internships and Training
  internshipsTraining: [],

  // Category 12: Achievements and Awards
  achievements: [],

  // Category 13: Volunteer Experience
  volunteerExperience: [],

  // Category 14: Publications and Research
  publicationsResearch: [],

  // Category 15: Professional Memberships
  professionalMemberships: [],

  // Category 16: Career Preferences
  careerPreferences: {
    targetJobTitles: "",
    preferredRoles: [],
    preferredIndustries: [],
    preferredLocations: [],
    employmentTypes: [],
    workModes: [],
    workMode: "",
    careerLevel: "",
    expectedSalary: "",
    salaryExpectation: "",
    salaryCurrency: "",
    noticePeriod: "",
    availability: "",
    willingToRelocate: false,
    additionalPreferences: "",
  },

  // Category 17: Measurable Achievements
  measurableAchievements: [],

  // Category 18: Management and Leadership
  managementLeadership: [],

  // Category 19: Industry-Specific Experience
  industryExperience: [],

  // Category 20: Portfolio and Online Presence
  portfolioLinks: [],

  // Category 21: Career Gaps and Transitions
  careerGapsTransitions: [],

  // Category 22: Additional Professional Information
  additionalInformation: [],

  // Category 23: References
  references: [],

  // Category 24: Custom Resume Sections
  customResumeSections: [],

  // Category 25: Supporting Documents
  supportingDocuments: [],

  // Legacy compatibility fields
  skills: [],
  socialLinks: {
    linkedin: "",
    github: "",
    website: "",
  },

  // Record recovery and change tracking
  deletedRecords: [],
  changeHistory: [],

  updatedAt: null,
});

function createRecordId(section) {
  const uniqueId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return `${section}-${uniqueId}`;
}

function normalizeRecords(section, records) {
  if (!Array.isArray(records)) return [];

  return records.map((record, index) => {
    const safeRecord =
      record && typeof record === "object" && !Array.isArray(record)
        ? record
        : { value: record };

    return {
      ...safeRecord,
      id: safeRecord.id || `legacy-${section}-${index}`,
    };
  });
}

/**
 * Converts an existing profile into the new Master Profile structure.
 * Existing fields are preserved instead of being discarded.
 */
export function migrateToMasterProfile(existingProfile = {}) {
  const defaults = createEmptyMasterProfile();

  const existing =
    existingProfile &&
    typeof existingProfile === "object" &&
    !Array.isArray(existingProfile)
      ? existingProfile
      : {};

  const migrated = {
    ...defaults,
    ...existing,
  };

  // Preserve and merge personal information.
  migrated.personalInfo = {
    ...defaults.personalInfo,
    ...(existing.personalInfo || {}),
  };

  // Preserve existing professional links.
  migrated.socialLinks = {
    ...defaults.socialLinks,
    ...(existing.socialLinks || {}),
  };

  // Preserve career preferences.
  migrated.careerPreferences = {
    ...defaults.careerPreferences,
    ...(existing.careerPreferences || {}),
  };

  // Keep the existing skills data available.
  migrated.skills = Array.isArray(existing.skills)
    ? existing.skills
    : [];

  // Copy legacy skills into the new technical skills field
  // only when the new field has not already been populated.
  migrated.technicalSkills =
    Array.isArray(existing.technicalSkills) &&
    existing.technicalSkills.length > 0
      ? existing.technicalSkills
      : migrated.skills;

  // Normalize every repeatable category.
 MASTER_PROFILE_ARRAY_SECTIONS.forEach((section) => {
  migrated[section] = normalizeRecords(
    section,
    migrated[section]
  );
});

  migrated.deletedRecords = Array.isArray(existing.deletedRecords)
    ? existing.deletedRecords
    : [];

  migrated.changeHistory = Array.isArray(existing.changeHistory)
    ? existing.changeHistory
    : [];

  return migrated;
}

/**
 * Creates a new record for a repeatable profile category.
 */
export function createMasterProfileRecord(section, recordData = {}) {
  if (!MASTER_PROFILE_ARRAY_SECTIONS.includes(section)) {
    throw new Error(`Invalid repeatable profile section: ${section}`);
  }

  return {
    ...recordData,
    // Forms assign IDs before saving. Preserve those IDs so the wizard can
    // recognize the same record on the next edit instead of replacing it.
    id:
      typeof recordData.id === "string" && recordData.id.trim()
        ? recordData.id
        : createRecordId(section),
    createdAt: recordData.createdAt || new Date().toISOString(),
    updatedAt: recordData.updatedAt || null,
  };
}

/**
 * Adds a record without replacing existing records.
 */
export function addMasterProfileRecord(profile, section, recordData) {
  if (!MASTER_PROFILE_ARRAY_SECTIONS.includes(section)) {
    throw new Error(`Invalid profile section: ${section}`);
  }

  const currentProfile = migrateToMasterProfile(profile);

  const newRecord = createMasterProfileRecord(section, recordData);

  return {
    ...currentProfile,
    [section]: [
      ...currentProfile[section],
      newRecord,
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Updates only the selected record.
 */
export function updateMasterProfileRecord(
  profile,
  section,
  recordId,
  changes
) {
  if (!MASTER_PROFILE_ARRAY_SECTIONS.includes(section)) {
    throw new Error(`Invalid profile section: ${section}`);
  }

  const currentProfile = migrateToMasterProfile(profile);

  return {
    ...currentProfile,

    [section]: currentProfile[section].map((record) =>
      record.id === recordId
        ? {
            ...record,
            ...changes,
            id: record.id,
            updatedAt: new Date().toISOString(),
          }
        : record
    ),

    updatedAt: new Date().toISOString(),
  };
}

/**
 * Moves a record to deletedRecords instead of permanently deleting it.
 */
export function softDeleteMasterProfileRecord(
  profile,
  section,
  recordId
) {
  if (!MASTER_PROFILE_ARRAY_SECTIONS.includes(section)) {
    throw new Error(`Invalid profile section: ${section}`);
  }

  const currentProfile = migrateToMasterProfile(profile);

  const record = currentProfile[section].find(
    (item) => item.id === recordId
  );

  if (!record) {
    return currentProfile;
  }

  const deletedEntry = {
    id: `deleted-${record.id}-${Date.now()}`,
    section,
    record: { ...record },
    deletedAt: new Date().toISOString(),
  };

  return {
    ...currentProfile,

    [section]: currentProfile[section].filter(
      (item) => item.id !== recordId
    ),

    deletedRecords: [
      ...currentProfile.deletedRecords,
      deletedEntry,
    ],

    updatedAt: new Date().toISOString(),
  };
}

/**
 * Restores a previously deleted record.
 */
export function restoreMasterProfileRecord(profile, deletedEntryId) {
  const currentProfile = migrateToMasterProfile(profile);

  const deletedEntry = currentProfile.deletedRecords.find(
    (item) => item.id === deletedEntryId
  );

  if (!deletedEntry) {
    return currentProfile;
  }

  if (!MASTER_PROFILE_ARRAY_SECTIONS.includes(deletedEntry.section)) {
    throw new Error("The deleted record has an invalid section.");
  }

  const alreadyExists = currentProfile[deletedEntry.section].some(
    (item) => item.id === deletedEntry.record.id
  );

  if (alreadyExists) {
    throw new Error("This record already exists in the profile.");
  }

  return {
    ...currentProfile,

    [deletedEntry.section]: [
      ...currentProfile[deletedEntry.section],
      deletedEntry.record,
    ],

    deletedRecords: currentProfile.deletedRecords.filter(
      (item) => item.id !== deletedEntryId
    ),

    updatedAt: new Date().toISOString(),
  };
}

/**
 * Adds a field-level change history entry.
 */
export function addProfileChangeHistory(
  profile,
  {
    section,
    recordId = null,
    field,
    oldValue,
    newValue,
    action = "UPDATE",
    source = "MANUAL",
  }
) {
  const currentProfile = migrateToMasterProfile(profile);

  const historyEntry = {
    id: `history-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    section,
    recordId,
    field,
    oldValue,
    newValue,
    action,
    source,
    changedAt: new Date().toISOString(),
  };

  return {
    ...currentProfile,

    changeHistory: [
      ...currentProfile.changeHistory,
      historyEntry,
    ],

    updatedAt: new Date().toISOString(),
  };
}
