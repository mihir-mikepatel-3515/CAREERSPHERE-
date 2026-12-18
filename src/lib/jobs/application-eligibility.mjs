export const APPLICATION_PROFILE_THRESHOLD = 60;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasValidPhone(value) {
  if (!hasText(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function hasRequiredRecord(records, fields) {
  return Array.isArray(records) && records.some((record) =>
    fields.every((field) => hasText(record?.[field]))
  );
}

function getSkillNames(profile) {
  const sections = [
    profile?.technicalSkills,
    profile?.skills,
    profile?.softSkills,
  ];
  return [...new Set(sections.flatMap((section) => (
    Array.isArray(section) ? section : []
  )).map((skill) => (
    typeof skill === "string" ? skill.trim() : String(skill?.skillName || skill?.name || "").trim()
  )).filter(Boolean).map((skill) => skill.toLowerCase()))];
}

export function getApplicationProfileEligibility(
  profile = {},
  completionPercentage = 0,
  account = {}
) {
  const personalInfo = profile?.personalInfo || {};
  const fullName = personalInfo.fullName || account.name || "";
  const email = personalInfo.email || account.email || "";
  const mobile = personalInfo.mobile || account.mobile || "";
  const headline = profile?.professionalHeadline || personalInfo.headline || "";
  const location = personalInfo.location || [personalInfo.city, personalInfo.country].filter(Boolean).join(", ");
  const missingSections = [];

  if (!hasText(fullName) || !EMAIL_PATTERN.test(String(email).trim()) || !hasValidPhone(String(mobile))) {
    missingSections.push("Personal Information");
  }
  if (!hasText(headline)) missingSections.push("Professional Designation");
  if (!hasText(location)) missingSections.push("Location");
  if (!getSkillNames(profile).length) missingSections.push("Skills");

  const hasQualifications =
    hasRequiredRecord(profile?.education, ["degree", "institution"]) ||
    hasRequiredRecord(profile?.certifications, ["certificateName", "issuingOrganization"]) ||
    hasRequiredRecord(profile?.internshipsTraining, ["title", "organization"]);
  if (!hasQualifications) missingSections.push("Education or Qualifications");
  if (!hasText(profile?.professionalSummary)) missingSections.push("Professional Summary");

  const percentage = Math.min(100, Math.max(0, Number(completionPercentage) || 0));
  if (percentage < APPLICATION_PROFILE_THRESHOLD) {
    missingSections.push("Master Profile completion");
  }

  return {
    eligible: missingSections.length === 0,
    percentage,
    threshold: APPLICATION_PROFILE_THRESHOLD,
    missingSections,
  };
}
