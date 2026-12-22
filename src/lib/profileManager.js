import {
  getCurrentMember,
  updateProfileForCurrentUser,
} from "@/lib/memberAuth";

import {
  createEmptyMasterProfile,
  migrateToMasterProfile,
  MASTER_PROFILE_ARRAY_SECTIONS,
  MASTER_PROFILE_OBJECT_SECTIONS,
  MASTER_PROFILE_TEXT_SECTIONS,
  addMasterProfileRecord,
  updateMasterProfileRecord,
  softDeleteMasterProfileRecord,
  restoreMasterProfileRecord,
  addProfileChangeHistory,
} from "@/lib/masterProfileSchema";

export { MASTER_PROFILE_ARRAY_SECTIONS };

const PROFILE_STORAGE_PREFIX = "careersphere-profile-";
const PROPOSAL_STORAGE_PREFIX = "careersphere-proposals-";

const ALLOWED_ARRAY_SECTIONS = MASTER_PROFILE_ARRAY_SECTIONS;

const ALLOWED_ACTIONS = [
  "ADD",
  "UPDATE",
  "DELETE",
  "UNCHANGED",
  "NEEDS_CLARIFICATION",
];

const BLOCKED_PATH_PARTS = [
  "__proto__",
  "prototype",
  "constructor",
];

// Required fields taken from the actual profile forms.
const REQUIRED_RECORD_FIELDS = {
  workExperience: ["company", "jobTitle"],
  education: ["degree", "institution"],
  internshipsTraining: ["title", "organization"],
  careerGapsTransitions: ["reason"],
  technicalSkills: ["skillName"],
  softSkills: ["skillName"],
  industryExperience: ["jobTitle", "organization"],
  managementLeadership: ["leadershipTitle", "organization"],
  projects: ["projectName", "description"],
  certifications: ["certificateName", "issuingOrganization"],
  achievements: ["title", "issuingOrganization"],
  measurableAchievements: ["achievementTitle", "impact"],
  publicationsResearch: ["title"],
  volunteerExperience: ["role", "organization"],
  languages: ["language"],
  professionalMemberships: ["organization"],
  portfolioLinks: ["platform", "url"],
  additionalInformation: ["title", "details"],
  references: ["fullName"],
  customResumeSections: ["sectionTitle", "content"],
  supportingDocuments: ["documentTitle"],
};

const RECORD_IDENTITY_FIELDS = {
  workExperience: ["company", "jobTitle"],
  education: ["degree", "institution"],
  internshipsTraining: ["title", "organization"],
  careerGapsTransitions: ["reason"],
  technicalSkills: ["skillName"],
  softSkills: ["skillName"],
  industryExperience: ["jobTitle", "organization"],
  managementLeadership: ["leadershipTitle", "organization"],
  projects: ["projectName"],
  certifications: ["certificateName", "issuingOrganization"],
  achievements: ["title", "issuingOrganization"],
  measurableAchievements: ["achievementTitle"],
  publicationsResearch: ["title"],
  volunteerExperience: ["role", "organization"],
  languages: ["language"],
  professionalMemberships: ["organization"],
  portfolioLinks: ["url"],
  additionalInformation: ["title"],
  references: ["fullName"],
  customResumeSections: ["sectionTitle"],
  supportingDocuments: ["documentTitle"],
};

const PERSONAL_INFO_FIELD_ALIASES = {
  "full name": "fullName",
  name: "fullName",
  email: "email",
  "email address": "email",
  mobile: "mobile",
  "mobile number": "mobile",
  phone: "mobile",
  "phone number": "mobile",
  location: "location",
  address: "address",
  city: "city",
  country: "country",
  headline: "headline",
  "professional headline": "headline",
  "date of birth": "dateOfBirth",
  nationality: "nationality",
};

function resolvePersonalInfoField(proposal = {}) {
  const pathParts = typeof proposal.path === "string" ? proposal.path.split(".") : [];
  const pathField = pathParts[0] === "personalInfo" ? pathParts[1] : null;
  if (pathField && Object.prototype.hasOwnProperty.call(createEmptyProfile().personalInfo, pathField)) {
    return pathField;
  }

  const label = String(proposal.fieldLabel || proposal.field || "")
    .trim()
    .toLowerCase();
  return PERSONAL_INFO_FIELD_ALIASES[label] || null;
}

function normalizeMatchValue(value) {
  if (value === null || value === undefined) return "";

  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
}

function isMeaningfulProposalValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function findMatchingProfileRecord(profile, section, proposedValue, recordId = null) {
  if (!ALLOWED_ARRAY_SECTIONS.includes(section) || !Array.isArray(profile?.[section])) {
    return null;
  }

  if (recordId) {
    return profile[section].find((record) => record.id === recordId) || null;
  }

  if (!proposedValue || typeof proposedValue !== "object" || Array.isArray(proposedValue)) {
    return null;
  }

  const identityFields = RECORD_IDENTITY_FIELDS[section] || [];
  if (!identityFields.length) return null;

  return profile[section].find((record) => {
    const identityMatches = identityFields.every((field) => {
      const incoming = normalizeMatchValue(proposedValue[field]);
      const existing = normalizeMatchValue(record?.[field]);
      return incoming && existing && incoming === existing;
    });

    if (!identityMatches) return false;

    // Avoid merging separate roles or qualifications that share a name.
    const conflictFields = {
      workExperience: ["startDate", "endDate"],
      education: ["fieldOfStudy", "startDate", "endDate"],
      internshipsTraining: ["trainingType", "startDate"],
      careerGapsTransitions: ["startDate", "endDate", "recordType"],
      industryExperience: ["industry", "customIndustry", "startDate", "endDate"],
      managementLeadership: ["startDate", "endDate", "leadershipLevel"],
      projects: ["repositoryUrl"],
      achievements: ["dateReceived", "achievementType"],
      measurableAchievements: ["organization", "startDate", "endDate"],
      publicationsResearch: ["doi", "url"],
      volunteerExperience: ["startDate", "endDate"],
      professionalMemberships: ["membershipId", "membershipType"],
      supportingDocuments: ["documentType", "issuer"],
      references: ["email"],
    }[section] || [];

    return !conflictFields.some((field) => {
      const incoming = normalizeMatchValue(proposedValue[field]);
      const existing = normalizeMatchValue(record?.[field]);
      return incoming && existing && incoming !== existing;
    });
  }) || null;
}

function mergeRecordWithoutErasing(existingRecord, incomingRecord) {
  const merged = { ...existingRecord };

  Object.entries(incomingRecord || {}).forEach(([key, value]) => {
    if (["id", "createdAt", "updatedAt"].includes(key)) return;
    if (!isMeaningfulProposalValue(value)) return;

    const currentValue = merged[key];

    if (
      typeof currentValue === "string" &&
      typeof value === "string" &&
      normalizeMatchValue(currentValue) === normalizeMatchValue(value)
    ) {
      return;
    }

    // Do not replace richer structured data with a less informative value.
    if (Array.isArray(currentValue) && Array.isArray(value)) {
      const combined = [...currentValue];
      value.forEach((item) => {
        const fingerprint = normalizeMatchValue(
          typeof item === "object" ? JSON.stringify(item) : item
        );
        const exists = combined.some((current) =>
          normalizeMatchValue(
            typeof current === "object" ? JSON.stringify(current) : current
          ) === fingerprint
        );
        if (!exists) combined.push(item);
      });
      merged[key] = combined;
      return;
    }

    merged[key] = value;
  });

  return {
    ...merged,
    id: existingRecord.id,
    createdAt: existingRecord.createdAt,
    updatedAt: new Date().toISOString(),
  };
}

function mergeObjectWithoutErasing(existingObject = {}, incomingObject = {}) {
  const merged = { ...existingObject };

  Object.entries(incomingObject || {}).forEach(([key, value]) => {
    if (!isMeaningfulProposalValue(value)) return;
    merged[key] = value;
  });

  return merged;
}

function comparableRecord(record = {}) {
  const result = { ...record };
  delete result.id;
  delete result.createdAt;
  delete result.updatedAt;
  return result;
}

function areRecordsEqual(first, second) {
  return JSON.stringify(comparableRecord(first)) ===
    JSON.stringify(comparableRecord(second));
}

// --------------------------------------------------
// EMPTY PROFILE
// --------------------------------------------------

export function createEmptyProfile() {
  return createEmptyMasterProfile();
}

// --------------------------------------------------
// MEMBER STORAGE
// --------------------------------------------------

function getMemberStorageKey(prefix) {
  const member = getCurrentMember();

  if (!member?.id) return null;

  return `${prefix}${member.id}`;
}

function mergeProfileDefaults(savedProfile) {
  return migrateToMasterProfile(savedProfile || {});
}

// --------------------------------------------------
// PROFILE STORAGE
// --------------------------------------------------

export function getProfileData() {
  if (typeof window === "undefined") {
    return createEmptyProfile();
  }

  const key = getMemberStorageKey(PROFILE_STORAGE_PREFIX);

  if (!key) return createEmptyProfile();

  try {
    const savedProfile = localStorage.getItem(key);

    if (savedProfile) {
      return mergeProfileDefaults(JSON.parse(savedProfile));
    }

    const memberProfile = getCurrentMember()?.profile;
    if (memberProfile && typeof memberProfile === "object" && Object.keys(memberProfile).length > 0) {
      return mergeProfileDefaults(memberProfile);
    }

    return createEmptyProfile();
  } catch (error) {
    console.error("Unable to load member profile:", error);
    return createEmptyProfile();
  }
}

export async function commitApprovedProfile(profile) {
  const key = getMemberStorageKey(PROFILE_STORAGE_PREFIX);
  if (!key) throw new Error("Please sign in again.");
  const updated = { ...mergeProfileDefaults(profile), updatedAt: new Date().toISOString() };
  const { commitProfile } = await import("./supabase/userDataSync.js");
  await commitProfile(key, updated);
  updateProfileForCurrentUser(updated);
  window.dispatchEvent(new Event("careersphere-profile-updated"));
}

export function saveProfileData(profile) {
  if (typeof window === "undefined") {
    return {
      success: false,
      message: "Browser storage unavailable.",
    };
  }

  const key = getMemberStorageKey(PROFILE_STORAGE_PREFIX);

  if (!key) {
    return {
      success: false,
      message: "Member session not found.",
    };
  }

  try {
    const updatedProfile = {
      ...mergeProfileDefaults(profile),
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(key, JSON.stringify(updatedProfile));
    updateProfileForCurrentUser(updatedProfile);
    window.dispatchEvent(
      new Event("careersphere-profile-updated")
    );

    return {
      success: true,
      profile: updatedProfile,
    };
  } catch (error) {
    console.error("Unable to save profile:", error);

    return {
      success: false,
      message: "Unable to save profile information.",
    };
  }
}

export function updateProfileSection(section, value) {
  const profile = getProfileData();

  const protectedSections = [
    "id",
    "deletedRecords",
    "changeHistory",
    "updatedAt",
  ];

  if (
    !Object.prototype.hasOwnProperty.call(profile, section) ||
    protectedSections.includes(section)
  ) {
    return {
      success: false,
      message: "Invalid profile section.",
    };
  }

  const oldValue = profile[section];

  const updatedProfile = {
    ...profile,
    [section]: value,
  };

  const historyProfile = addProfileChangeHistory(updatedProfile, {
    section,
    field: section,
    oldValue,
    newValue: value,
    action: "UPDATE",
    source: "MANUAL",
  });

  return saveProfileData(historyProfile);
}

// --------------------------------------------------
// MANUAL PROFILE RECORDS
// --------------------------------------------------

export function addProfileRecord(section, record) {
  if (!ALLOWED_ARRAY_SECTIONS.includes(section)) {
    return {
      success: false,
      message: "Invalid profile section.",
    };
  }

  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record)
  ) {
    return {
      success: false,
      message: "Invalid profile record.",
    };
  }

  try {
    const profile = getProfileData();

    const updatedProfile = addMasterProfileRecord(
      profile,
      section,
      record
    );

    const newRecord =
      updatedProfile[section][updatedProfile[section].length - 1];

    const historyProfile = addProfileChangeHistory(updatedProfile, {
      section,
      recordId: newRecord.id,
      field: "*",
      oldValue: null,
      newValue: newRecord,
      action: "ADD",
      source: "MANUAL",
    });

    const result = saveProfileData(historyProfile);

    return result.success
      ? { ...result, record: newRecord }
      : result;
  } catch (error) {
    console.error("Unable to add profile record:", error);

    return {
      success: false,
      message: error.message || "Unable to add profile record.",
    };
  }
}

export function updateProfileRecord(section, recordId, changes) {
  if (
    !ALLOWED_ARRAY_SECTIONS.includes(section) ||
    !recordId ||
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes)
  ) {
    return {
      success: false,
      message: "Invalid record update.",
    };
  }

  try {
    const profile = getProfileData();

    const oldRecord = profile[section].find(
      (record) => record.id === recordId
    );

    if (!oldRecord) {
      return {
        success: false,
        message: "Profile record not found.",
      };
    }

    const updatedProfile = updateMasterProfileRecord(
      profile,
      section,
      recordId,
      changes
    );

    const historyProfile = addProfileChangeHistory(updatedProfile, {
      section,
      recordId,
      field: "*",
      oldValue: oldRecord,
      newValue: {
        ...oldRecord,
        ...changes,
        id: oldRecord.id,
      },
      action: "UPDATE",
      source: "MANUAL",
    });

    return saveProfileData(historyProfile);
  } catch (error) {
    console.error("Unable to update profile record:", error);

    return {
      success: false,
      message: error.message || "Unable to update profile record.",
    };
  }
}

export function deleteProfileRecord(section, recordId) {
  if (!ALLOWED_ARRAY_SECTIONS.includes(section) || !recordId) {
    return {
      success: false,
      message: "Invalid record deletion.",
    };
  }

  try {
    const profile = getProfileData();

    const oldRecord = profile[section].find(
      (record) => record.id === recordId
    );

    if (!oldRecord) {
      return {
        success: false,
        message: "Profile record not found.",
      };
    }

    const updatedProfile = softDeleteMasterProfileRecord(
      profile,
      section,
      recordId
    );

    const historyProfile = addProfileChangeHistory(updatedProfile, {
      section,
      recordId,
      field: "*",
      oldValue: oldRecord,
      newValue: null,
      action: "DELETE",
      source: "MANUAL",
    });

    return saveProfileData(historyProfile);
  } catch (error) {
    console.error("Unable to delete profile record:", error);

    return {
      success: false,
      message: error.message || "Unable to delete profile record.",
    };
  }
}

// --------------------------------------------------
// DELETED RECORDS / RECOVERY
// --------------------------------------------------

export function getDeletedProfileRecords() {
  return getProfileData().deletedRecords || [];
}

export function restoreDeletedProfileRecord(deletedEntryId) {
  if (!deletedEntryId) {
    return {
      success: false,
      message: "Deleted record ID is required.",
    };
  }

  try {
    const profile = getProfileData();

    const deletedEntry = profile.deletedRecords.find(
      (item) => item.id === deletedEntryId
    );

    if (!deletedEntry) {
      return {
        success: false,
        message: "Deleted record not found.",
      };
    }

    const updatedProfile = restoreMasterProfileRecord(
      profile,
      deletedEntryId
    );

    const historyProfile = addProfileChangeHistory(updatedProfile, {
      section: deletedEntry.section,
      recordId: deletedEntry.record.id,
      field: "*",
      oldValue: null,
      newValue: deletedEntry.record,
      action: "RESTORE",
      source: "MANUAL",
    });

    return saveProfileData(historyProfile);
  } catch (error) {
    console.error("Unable to restore profile record:", error);

    return {
      success: false,
      message: error.message || "Unable to restore profile record.",
    };
  }
}

// --------------------------------------------------
// PROPOSAL STORAGE
// --------------------------------------------------

export function getProfileProposals() {
  if (typeof window === "undefined") return [];

  const key = getMemberStorageKey(PROPOSAL_STORAGE_PREFIX);

  if (!key) return [];

  try {
    const proposals = JSON.parse(localStorage.getItem(key) || "[]");

    return Array.isArray(proposals)
      ? proposals.filter(
          (proposal) =>
            !(proposal?.status === "PENDING" && proposal?.action === "UNCHANGED")
        )
      : [];
  } catch (error) {
    console.error("Unable to load profile proposals:", error);
    return [];
  }
}

export function getPendingProposals() {
  return getProfileProposals().filter(
    (proposal) =>
      proposal?.status === "PENDING" && proposal?.action !== "UNCHANGED"
  );
}

export function saveProfileProposals(proposals) {
  if (typeof window === "undefined") {
    return {
      success: false,
      message: "Browser storage unavailable.",
    };
  }

  const key = getMemberStorageKey(PROPOSAL_STORAGE_PREFIX);

  if (!key) {
    return {
      success: false,
      message: "Member session not found.",
    };
  }

  if (!Array.isArray(proposals)) {
    return {
      success: false,
      message: "Invalid proposals.",
    };
  }

  try {
    localStorage.setItem(key, JSON.stringify(proposals));

    return {
      success: true,
      proposals,
    };
  } catch (error) {
    console.error("Unable to save proposals:", error);

    return {
      success: false,
      message: "Unable to save profile suggestions.",
    };
  }
}

// --------------------------------------------------
// PROPOSAL SECTION ALIASES
// --------------------------------------------------

const PROPOSAL_SECTION_ALIASES = {
  "personal information": "personalInfo",
  "personal info": "personalInfo",
  "full name": "personalInfo",
  name: "personalInfo",
  email: "personalInfo",
  "email address": "personalInfo",
  mobile: "personalInfo",
  phone: "personalInfo",
  "phone number": "personalInfo",
  location: "personalInfo",

  "professional headline": "professionalHeadline",
  "professional summary": "professionalSummary",

  "work experience": "workExperience",
  education: "education",
  "internships and training": "internshipsTraining",
  "internships training": "internshipsTraining",
  "career gaps and transitions": "careerGapsTransitions",
  "career gaps transitions": "careerGapsTransitions",

  "technical skills": "technicalSkills",
  "soft skills": "softSkills",
  "industry experience": "industryExperience",
  "management and leadership": "managementLeadership",
  "management leadership": "managementLeadership",

  projects: "projects",
  "certifications and licenses": "certifications",
  certifications: "certifications",
  achievements: "achievements",
  "measurable professional achievements": "measurableAchievements",
  "measurable achievements": "measurableAchievements",
  "publications and research": "publicationsResearch",
  "publications research": "publicationsResearch",
  "volunteer experience": "volunteerExperience",
  languages: "languages",
  "professional memberships": "professionalMemberships",

  "career preferences": "careerPreferences",
  "portfolio and online presence": "portfolioLinks",
  "portfolio links": "portfolioLinks",
  "additional professional information": "additionalInformation",
  "additional information": "additionalInformation",
  references: "references",
  "custom resume sections": "customResumeSections",
  "supporting documents": "supportingDocuments",
};

// --------------------------------------------------
// RESOLVE PROPOSAL SECTION
// --------------------------------------------------

function resolveProposalSection(proposal = {}) {
  const candidates = [
    proposal.section,
    proposal.path,
    proposal.field,
    proposal.fieldLabel,
  ].filter(Boolean);

  const allSections = [
    ...MASTER_PROFILE_ARRAY_SECTIONS,
    ...MASTER_PROFILE_OBJECT_SECTIONS,
    ...MASTER_PROFILE_TEXT_SECTIONS,
  ];

  for (const candidate of candidates) {
    const normalized = String(candidate)
      .trim()
      .toLowerCase()
      .replace(/[_-]/g, " ");

    const firstPart = normalized.split(".")[0].trim();

    if (PROPOSAL_SECTION_ALIASES[firstPart]) {
      return PROPOSAL_SECTION_ALIASES[firstPart];
    }

    if (PROPOSAL_SECTION_ALIASES[normalized]) {
      return PROPOSAL_SECTION_ALIASES[normalized];
    }

    const matchingSection = allSections.find(
      (section) =>
        section.toLowerCase() === firstPart ||
        section.toLowerCase() === normalized
    );

    if (matchingSection) {
      return matchingSection;
    }
  }

  return null;
}

// --------------------------------------------------
// VALIDATE ARRAY RECORD PROPOSALS
// --------------------------------------------------

function getRecordProposalIssue(section, proposedValue) {
  if (!ALLOWED_ARRAY_SECTIONS.includes(section)) {
    return "";
  }

  if (
    !proposedValue ||
    typeof proposedValue !== "object" ||
    Array.isArray(proposedValue)
  ) {
    return "The extracted information is not a structured profile record. Please enter the missing details manually.";
  }

  const requiredFields = REQUIRED_RECORD_FIELDS[section] || [];

  const missingFields = requiredFields.filter((field) => {
    const value = proposedValue[field];

    return typeof value !== "string" || !value.trim();
  });

  if (missingFields.length > 0) {
    return `Please provide the following required information: ${missingFields.join(", ")}.`;
  }

  return "";
}

// --------------------------------------------------
// CREATE PROFILE PROPOSALS
// --------------------------------------------------

export function createProfileProposals(items, source = "AI_TEXT", preview = false) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      success: false,
      message: "No suggestions were provided.",
    };
  }

  const currentProposals = preview ? [] : getProfileProposals();
  const currentProfile = getProfileData();
  const createdAt = new Date().toISOString();
  const newProposals = [];
  let skippedExistingCount = 0;

  items.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;

    const resolvedSection = resolveProposalSection(item);
    let action = ALLOWED_ACTIONS.includes(item.action)
      ? item.action
      : "NEEDS_CLARIFICATION";
    let proposedValue = item.proposedValue ?? null;
    let oldValue = item.oldValue ?? null;
    let recordId = item.recordId || null;
    let question = item.question || "";

    if (resolvedSection && ALLOWED_ARRAY_SECTIONS.includes(resolvedSection)) {
      const matchedRecord = findMatchingProfileRecord(
        currentProfile,
        resolvedSection,
        proposedValue,
        recordId
      );

      if (matchedRecord && ["ADD", "UPDATE"].includes(action)) {
        recordId = matchedRecord.id;
        oldValue = matchedRecord;
        proposedValue = mergeRecordWithoutErasing(matchedRecord, proposedValue);
        action = areRecordsEqual(matchedRecord, proposedValue)
          ? "UNCHANGED"
          : "UPDATE";
      } else if (action === "UPDATE" && !matchedRecord) {
        action = "NEEDS_CLARIFICATION";
        question = question || "I could not confidently identify which existing record should be updated. Please select or edit the correct record.";
      }

      if (action === "ADD") {
        const issue = getRecordProposalIssue(resolvedSection, proposedValue);
        if (issue) {
          action = "NEEDS_CLARIFICATION";
          question = question || issue;
        }
      }

      if (action === "UPDATE" && (!recordId || !proposedValue || typeof proposedValue !== "object" || Array.isArray(proposedValue))) {
        action = "NEEDS_CLARIFICATION";
        question = question || "The update needs a matching existing record and structured field values.";
      }

      if (action === "DELETE" && !recordId) {
        action = "NEEDS_CLARIFICATION";
        question = question || "Please identify the exact existing record to delete. The system will not delete an entire profile section.";
      }
    } else if (
      resolvedSection === "personalInfo" &&
      !proposedValue?.constructor?.name?.includes("Object") &&
      ["ADD", "UPDATE"].includes(action)
    ) {
      const personalField = resolvePersonalInfoField(item);
      if (!isMeaningfulProposalValue(proposedValue)) {
        action = "NEEDS_CLARIFICATION";
        question = question || "Please provide a non-empty value for this personal information field.";
      } else if (!personalField) {
        action = "NEEDS_CLARIFICATION";
        question = question || "Please identify which personal information field this value belongs to.";
      } else {
        const existingValue = currentProfile.personalInfo?.[personalField] ?? "";
        const incomingValue = String(proposedValue ?? "").trim();
        item.path = `personalInfo.${personalField}`;
        if (normalizeMatchValue(existingValue) === normalizeMatchValue(incomingValue)) {
          action = "UNCHANGED";
          oldValue = existingValue;
        } else if (String(existingValue).trim()) {
          action = "UPDATE";
          oldValue = existingValue;
        }
      }
    } else if (
      resolvedSection &&
      MASTER_PROFILE_OBJECT_SECTIONS.includes(resolvedSection) &&
      ["ADD", "UPDATE"].includes(action) &&
      proposedValue &&
      typeof proposedValue === "object" &&
      !Array.isArray(proposedValue)
    ) {
      const existingObject = currentProfile[resolvedSection] || {};
      const changedEntries = Object.entries(proposedValue).filter(([key, value]) => {
        return isMeaningfulProposalValue(value) &&
          normalizeMatchValue(existingObject[key]) !== normalizeMatchValue(value);
      });

      if (changedEntries.length === 0) {
        action = "UNCHANGED";
        oldValue = existingObject;
      } else {
        // Only suggest fields that differ from what is already saved.
        proposedValue = Object.fromEntries(changedEntries);
        if (changedEntries.some(([key]) => isMeaningfulProposalValue(existingObject[key]))) {
          action = "UPDATE";
          oldValue = existingObject;
        } else {
          action = "ADD";
        }
      }
    } else if (
      resolvedSection &&
      MASTER_PROFILE_TEXT_SECTIONS.includes(resolvedSection) &&
      ["ADD", "UPDATE"].includes(action)
    ) {
      const existingText = currentProfile[resolvedSection] || "";
      const incomingText = String(proposedValue ?? "").trim();

      if (normalizeMatchValue(existingText) === normalizeMatchValue(incomingText)) {
        action = "UNCHANGED";
        oldValue = existingText;
      } else if (existingText.trim()) {
        action = "UPDATE";
        oldValue = existingText;
      }
    }

    if (action === "UNCHANGED") {
      skippedExistingCount += 1;
      return;
    }

    const proposal = {
      id: `PROP-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      source,
      field: item.field || item.section || "",
      fieldLabel: item.fieldLabel || item.field || item.section || "Profile information",
      section: resolvedSection,
      action,
      path: item.path || resolvedSection || "",
      oldValue,
      proposedValue,
      recordId,
      explanation: item.explanation || "",
      question: action === "NEEDS_CLARIFICATION"
        ? question || getRecordProposalIssue(resolvedSection, proposedValue) || "Please clarify this information before approval."
        : question,
      status: "PENDING",
      createdAt,
    };

    // Avoid showing the same pending suggestion again after repeated uploads.
    const duplicatePending = [...currentProposals, ...newProposals].some((existing) => {
      if (existing.status !== "PENDING") return false;
      if (existing.section !== proposal.section || existing.action !== proposal.action) return false;
      if (proposal.recordId && existing.recordId !== proposal.recordId) return false;
      return JSON.stringify(existing.proposedValue) === JSON.stringify(proposal.proposedValue);
    });

    if (!duplicatePending) newProposals.push(proposal);
  });

  if (newProposals.length === 0) {
    return {
      success: false,
      message:
        skippedExistingCount > 0
          ? "All extracted details are already saved in your Master Profile. Only new or updated information appears as suggestions."
          : "No new suggestions were found. These suggestions may already be pending for review.",
    };
  }

  if (preview) return { success: true, added: newProposals };
  const result = saveProfileProposals([
    ...currentProposals,
    ...newProposals,
  ]);

  return result.success
    ? { ...result, added: newProposals }
    : result;
}

// --------------------------------------------------
// SAFE PROFILE PATH HELPERS
// --------------------------------------------------

function getSafePath(path) {
  if (typeof path !== "string" || !path.trim()) {
    return null;
  }

  const parts = path.split(".");

  if (
    parts.some(
      (part) =>
        !part ||
        BLOCKED_PATH_PARTS.includes(part) ||
        /^\d+$/.test(part)
    )
  ) {
    return null;
  }

  return parts;
}

function getValueAtPath(object, path) {
  const parts = getSafePath(path);

  if (!parts) return undefined;

  return parts.reduce((current, part) => {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object"
    ) {
      return undefined;
    }

    return current[part];
  }, object);
}

function setValueAtPath(object, path, value) {
  const parts = getSafePath(path);

  if (!parts) return false;

  let current = object;

  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index];

    if (
      !current[part] ||
      typeof current[part] !== "object" ||
      Array.isArray(current[part])
    ) {
      return false;
    }

    current = current[part];
  }

  const lastPart = parts[parts.length - 1];

  if (!Object.prototype.hasOwnProperty.call(current, lastPart)) {
    return false;
  }

  current[lastPart] = value;

  return true;
}

// --------------------------------------------------
// APPLY APPROVED PROPOSALS
// --------------------------------------------------

function applyProposalToProfile(profile, proposal) {
  const { action, proposedValue, recordId } = proposal;

  if (
    action === "UNCHANGED" ||
    action === "NEEDS_CLARIFICATION"
  ) {
    return {
      success: false,
      message:
        "This suggestion needs clarification and cannot be approved yet.",
    };
  }

  const resolvedSection = resolveProposalSection(proposal);
  const rawPath = proposal.path || resolvedSection || "";
  const parts = getSafePath(rawPath);

  // -----------------------------------------------
  // ADD: OBJECT SECTIONS
  // -----------------------------------------------

  if (
    action === "ADD" &&
    resolvedSection &&
    MASTER_PROFILE_OBJECT_SECTIONS.includes(resolvedSection)
  ) {
    if (
      !profile[resolvedSection] ||
      typeof profile[resolvedSection] !== "object" ||
      Array.isArray(profile[resolvedSection])
    ) {
      profile[resolvedSection] = {};
    }

    if (
      proposedValue &&
      typeof proposedValue === "object" &&
      !Array.isArray(proposedValue)
    ) {
      profile[resolvedSection] = mergeObjectWithoutErasing(
        profile[resolvedSection],
        proposedValue
      );

      return {
        success: true,
        section: resolvedSection,
      };
    }

    if (resolvedSection === "personalInfo") {
      const targetField = resolvePersonalInfoField(proposal);

      if (!targetField) {
        return {
          success: false,
          message: `Could not identify the Personal Information field "${proposal.fieldLabel || proposal.field}".`,
        };
      }

      profile.personalInfo[targetField] = proposedValue;

      return {
        success: true,
        section: resolvedSection,
      };
    }

    if (resolvedSection === "careerPreferences") {
      if (proposedValue && typeof proposedValue === "object" && !Array.isArray(proposedValue)) {
        profile.careerPreferences = mergeObjectWithoutErasing(
          profile.careerPreferences || {},
          proposedValue
        );
      } else {
        profile.careerPreferences.additionalPreferences = String(
          proposedValue ?? ""
        );
      }

      return {
        success: true,
        section: resolvedSection,
      };
    }

    return {
      success: false,
      message:
        "The proposed information could not be mapped to this profile section.",
    };
  }

  // -----------------------------------------------
  // UPDATE: OBJECT SECTIONS
  // -----------------------------------------------

  if (
    action === "UPDATE" &&
    resolvedSection &&
    MASTER_PROFILE_OBJECT_SECTIONS.includes(resolvedSection) &&
    proposedValue &&
    typeof proposedValue === "object" &&
    !Array.isArray(proposedValue)
  ) {
    if (!proposedValue || typeof proposedValue !== "object" || Array.isArray(proposedValue)) {
      return { success: false, message: "The proposed profile fields are invalid." };
    }

    profile[resolvedSection] = mergeObjectWithoutErasing(
      profile[resolvedSection] || {},
      proposedValue
    );

    return { success: true, section: resolvedSection };
  }

  // -----------------------------------------------
  // ADD: TEXT SECTIONS
  // -----------------------------------------------

  if (
    action === "ADD" &&
    resolvedSection &&
    MASTER_PROFILE_TEXT_SECTIONS.includes(resolvedSection)
  ) {
    if (
      typeof proposedValue !== "string" &&
      typeof proposedValue !== "number"
    ) {
      return {
        success: false,
        message: "The proposed text is invalid.",
      };
    }

    profile[resolvedSection] = String(proposedValue);

    return {
      success: true,
      section: resolvedSection,
    };
  }

  // -----------------------------------------------
  // ADD: REPEATABLE ARRAY SECTIONS
  // -----------------------------------------------

  if (action === "ADD") {
    const section =
      resolvedSection ||
      (parts?.length ? parts[0] : null);

    if (
      !section ||
      !ALLOWED_ARRAY_SECTIONS.includes(section) ||
      !Array.isArray(profile[section])
    ) {
      return {
        success: false,
        message: `Could not identify the profile section for "${proposal.fieldLabel || proposal.field || "this suggestion"}".`,
      };
    }

    const issue = getRecordProposalIssue(section, proposedValue);

    if (issue) {
      return {
        success: false,
        message: issue,
      };
    }

    const matchingRecord = findMatchingProfileRecord(
      profile,
      section,
      proposedValue,
      proposal.recordId || null
    );

    if (matchingRecord) {
      const mergedRecord = mergeRecordWithoutErasing(
        matchingRecord,
        proposedValue
      );

      if (areRecordsEqual(matchingRecord, mergedRecord)) {
        return { success: true, section, unchanged: true };
      }

      const updatedProfile = updateMasterProfileRecord(
        profile,
        section,
        matchingRecord.id,
        mergedRecord
      );
      Object.assign(profile, updatedProfile);

      return { success: true, section, updated: true, recordId: matchingRecord.id };
    }

    const result = addMasterProfileRecord(profile, section, proposedValue);

    Object.assign(profile, result);

    return {
      success: true,
      section,
    };
  }

  // -----------------------------------------------
  // UPDATE / DELETE: EXISTING ARRAY RECORDS
  // -----------------------------------------------

  if (recordId) {
    const section =
      resolvedSection ||
      (parts?.length ? parts[0] : null);

    if (
      !section ||
      !ALLOWED_ARRAY_SECTIONS.includes(section) ||
      !Array.isArray(profile[section])
    ) {
      return {
        success: false,
        message: "Invalid profile record section.",
      };
    }

    const existingRecord = profile[section].find(
      (record) => record.id === recordId
    );

    if (!existingRecord) {
      return {
        success: false,
        message: "The original profile record no longer exists.",
      };
    }

    if (action === "DELETE") {
      const result = softDeleteMasterProfileRecord(
        profile,
        section,
        recordId
      );

      Object.assign(profile, result);

      return {
        success: true,
        section,
      };
    }

    if (
      action === "UPDATE" &&
      proposedValue &&
      typeof proposedValue === "object" &&
      !Array.isArray(proposedValue)
    ) {
      const mergedRecord = mergeRecordWithoutErasing(
        existingRecord,
        proposedValue
      );

      if (areRecordsEqual(existingRecord, mergedRecord)) {
        return { success: true, section, unchanged: true };
      }

      const result = updateMasterProfileRecord(
        profile,
        section,
        recordId,
        mergedRecord
      );

      Object.assign(profile, result);

      return {
        success: true,
        section,
      };
    }

    return {
      success: false,
      message: "Invalid profile record change.",
    };
  }

  // -----------------------------------------------
  // UPDATE / DELETE: NORMAL PROFILE FIELDS
  // -----------------------------------------------

  const path = proposal.path || "";
  const existingValue = getValueAtPath(profile, path);

  if (existingValue === undefined) {
    return {
      success: false,
      message:
        "The profile field does not exist. Please review this suggestion.",
    };
  }

  if (action === "UPDATE") {
    if (
      Array.isArray(existingValue) ||
      (existingValue !== null && typeof existingValue === "object")
    ) {
      return {
        success: false,
        message: "This field requires a record-based proposal.",
      };
    }

    const updated = setValueAtPath(
      profile,
      path,
      proposedValue
    );

    return {
      success: updated,
      message: updated ? "" : "Unable to update the profile field.",
    };
  }

  if (action === "DELETE") {
    const updated = setValueAtPath(
      profile,
      path,
      typeof existingValue === "string" ? "" : null
    );

    return {
      success: updated,
      message: updated ? "" : "Unable to remove the profile field.",
    };
  }

  return {
    success: false,
    message: "Unsupported proposal action.",
  };
}

// --------------------------------------------------
// ADD PROPOSAL HISTORY
// --------------------------------------------------

function addProposalHistory(profile, proposal) {
  const section =
    resolveProposalSection(proposal) ||
    proposal.path?.split(".")[0] ||
    "unknown";

  return addProfileChangeHistory(profile, {
    section,
    recordId: proposal.recordId || null,
    field: proposal.field || proposal.path || "",
    oldValue: proposal.oldValue,
    newValue: proposal.proposedValue,
    action: proposal.action,
    source: proposal.source || "AI_TEXT",
  });
}

// --------------------------------------------------
// APPROVE ONE PROPOSAL
// --------------------------------------------------

export function prepareApprovedProfile(profile, items) {
  const result = createProfileProposals(items, "AI_TEXT", true);
  if (!result.success) throw new Error(result.message);
  for (const proposal of result.added) {
    if (proposal.action === "NEEDS_CLARIFICATION") throw new Error(proposal.question);
    const applied = applyProposalToProfile(profile, proposal);
    if (!applied.success) throw new Error(applied.message);
    if (!applied.unchanged) profile = addProposalHistory(profile, proposal);
  }
  return profile;
}

export function approveProfileProposal(proposalId) {
  const proposals = getProfileProposals();

  const proposal = proposals.find(
    (item) => item.id === proposalId
  );

  if (!proposal || proposal.status !== "PENDING") {
    return {
      success: false,
      message: "Pending proposal not found.",
    };
  }

  const profile = getProfileData();

  const result = applyProposalToProfile(profile, proposal);

  if (!result.success) return result;

  if (!result.unchanged) {
    const historyProfile = addProposalHistory(profile, proposal);
    Object.assign(profile, historyProfile);
  }

  const profileResult = saveProfileData(profile);

  if (!profileResult.success) return profileResult;

  const updatedProposals = proposals.map((item) =>
    item.id === proposalId
      ? {
          ...item,
          status: "APPROVED",
          reviewedAt: new Date().toISOString(),
        }
      : item
  );

  const proposalResult = saveProfileProposals(updatedProposals);

  if (!proposalResult.success) {
    return {
      success: false,
      message:
        "Profile was saved, but proposal status could not be updated. Refresh and check before retrying.",
    };
  }

  return {
    success: true,
    profile: profileResult.profile,
    proposals: updatedProposals,
  };
}

// --------------------------------------------------
// CLARIFY AND APPROVE ONE PROPOSAL
// --------------------------------------------------

export function clarifyAndApproveProfileProposal(proposalId, proposedValue) {
  const proposals = getProfileProposals();
  const proposal = proposals.find(
    (item) => item.id === proposalId && item.status === "PENDING"
  );

  if (!proposal) {
    return { success: false, message: "Pending suggestion not found." };
  }

  const section = resolveProposalSection(proposal);
  if (!section) {
    return {
      success: false,
      message: "This suggestion could not be matched to a profile section. Use Edit to complete it in the manual profile form.",
    };
  }

  if (proposal.action === "DELETE") {
    return {
      success: false,
      message: "Delete suggestions cannot be converted into profile additions.",
    };
  }

  const normalizedValue = proposedValue;

  const arrayValue =
    ALLOWED_ARRAY_SECTIONS.includes(section) && typeof normalizedValue === "string"
      ? { description: normalizedValue }
      : normalizedValue;
  const candidate = {
    ...proposal,
    section,
    path: section,
    action: proposal.recordId ? "UPDATE" : "ADD",
    proposedValue: arrayValue,
  };

  if (ALLOWED_ARRAY_SECTIONS.includes(section)) {
    if (!arrayValue || typeof arrayValue !== "object" || Array.isArray(arrayValue)) {
      return { success: false, message: "Please provide the information as structured fields." };
    }
    const issue = getRecordProposalIssue(section, arrayValue);
    if (issue) return { success: false, message: issue };
  } else if (MASTER_PROFILE_OBJECT_SECTIONS.includes(section)) {
    if (!normalizedValue || typeof normalizedValue !== "object" || Array.isArray(normalizedValue)) {
      return { success: false, message: "Please provide the information as individual fields." };
    }
    if (!Object.values(normalizedValue).some((value) => String(value ?? "").trim())) {
      return { success: false, message: "Please complete at least one field before approving." };
    }
  } else if (MASTER_PROFILE_TEXT_SECTIONS.includes(section)) {
    if (typeof normalizedValue !== "string" || !normalizedValue.trim()) {
      return { success: false, message: "Please enter the missing information." };
    }
  }

  const updated = proposals.map((item) =>
    item.id === proposalId ? candidate : item
  );
  const saved = saveProfileProposals(updated);
  if (!saved.success) return saved;

  const result = approveProfileProposal(proposalId);
  if (!result.success) {
    saveProfileProposals(proposals);
    return result;
  }
  return result;
}

// --------------------------------------------------
// REJECT ONE PROPOSAL
// --------------------------------------------------

export function rejectProfileProposal(proposalId) {
  const proposals = getProfileProposals();

  const exists = proposals.some(
    (item) => item.id === proposalId && item.status === "PENDING"
  );

  if (!exists) {
    return {
      success: false,
      message: "Pending proposal not found.",
    };
  }

  const updatedProposals = proposals.map((item) =>
    item.id === proposalId
      ? {
          ...item,
          status: "REJECTED",
          reviewedAt: new Date().toISOString(),
        }
      : item
  );

  return saveProfileProposals(updatedProposals);
}

// --------------------------------------------------
// APPROVE ALL ELIGIBLE PROPOSALS
// --------------------------------------------------

export function approveAllEligibleProposals() {
  const proposals = getProfileProposals();

  const eligible = proposals.filter(
    (item) =>
      item.status === "PENDING" &&
      ["ADD", "UPDATE", "DELETE"].includes(item.action)
  );

  if (!eligible.length) {
    return {
      success: false,
      message: "No eligible pending suggestions.",
      failed: [],
    };
  }

  const profile = getProfileData();
  const approvedIds = [];
  const failed = [];

  for (const proposal of eligible) {
    try {
      const result = applyProposalToProfile(profile, proposal);

      if (!result.success) {
        failed.push({
          id: proposal.id,
          field: proposal.fieldLabel || proposal.field,
          message:
            result.message || "Unable to apply this suggestion.",
        });

        continue;
      }

      if (!result.unchanged) {
        const historyProfile = addProposalHistory(profile, proposal);
        Object.assign(profile, historyProfile);
      }

      approvedIds.push(proposal.id);
    } catch (error) {
      console.error("Approve all proposal failed:", proposal, error);

      failed.push({
        id: proposal.id,
        field: proposal.fieldLabel || proposal.field,
        message: error.message || "Unexpected approval error.",
      });
    }
  }

  if (approvedIds.length === 0) {
    return {
      success: false,
      message: "None of the pending suggestions could be approved.",
      approvedCount: 0,
      failed,
    };
  }

  if (Array.isArray(profile.changeHistory) && profile.changeHistory.length > 150) {
    profile.changeHistory = profile.changeHistory.slice(-150);
  }

  const profileResult = saveProfileData(profile);

  if (!profileResult.success) {
    return {
      success: false,
      message:
        profileResult.message || "Unable to save the approved profile.",
      approvedCount: 0,
      failed,
    };
  }

  const finalProposals = proposals.map((item) =>
    approvedIds.includes(item.id)
      ? {
          ...item,
          status: "APPROVED",
          reviewedAt: new Date().toISOString(),
        }
      : item
  );

  const proposalResult = saveProfileProposals(finalProposals);

  if (!proposalResult.success) {
    return {
      success: false,
      message:
        "The profile was saved, but proposal statuses could not be updated. Please refresh and check before retrying.",
      profile: profileResult.profile,
      approvedCount: approvedIds.length,
      failed,
    };
  }

  return {
    success: true,
    profile: profileResult.profile,
    proposals: finalProposals,
    approvedCount: approvedIds.length,
    failed,
  };
}

// --------------------------------------------------
// PROFILE COMPLETION
// --------------------------------------------------

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasRequiredRecordFields(record, fields) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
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

    if (!record || typeof record !== "object" || Array.isArray(record)) {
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

      if (skill && typeof skill === "object") {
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
        hasText(info.location),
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







export function getProfileCompletionDetails(profile = getProfileData()) {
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

export function getUnlockThresholds() {
  return { resume: 50, portfolio: 80 };
}

export function calculateProfileCompletion(profile = getProfileData()) {
  return getProfileCompletionDetails(profile).percentage;
}

export function canAccessResume(profile = getProfileData()) {
  return getProfileCompletionDetails(profile).resumeUnlocked;
}

export function canAccessPortfolio(profile = getProfileData()) {
  return getProfileCompletionDetails(profile).portfolioUnlocked;
}
