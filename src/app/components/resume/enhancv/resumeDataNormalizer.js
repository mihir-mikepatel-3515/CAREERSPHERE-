"use client";

import { safeExternalHref } from "@/lib/utils";
import { RESUME_TEMPLATES, resolveEnhancvTemplateId } from "@/data/resumeTemplates";
import {
  capitalizeEntity,
  cleanExtractionArtifacts,
  formatResumeDate,
  normalizeBulletLines,
} from "@/lib/resumeNormalizer.mjs";

export const FONT_PRESETS = [
  { id: "sans", label: "Modern Sans", stack: "Inter, 'Segoe UI', Arial, Helvetica, sans-serif" },
  { id: "classic", label: "Editorial Serif", stack: "Georgia, 'Times New Roman', serif" },
  { id: "geometric", label: "Clean Geometric", stack: "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" },
  { id: "technical", label: "Technical Mono-Head", stack: "'Segoe UI', 'Courier New', monospace, sans-serif" },
];

export const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "skills",
  "education",
  "projects",
  "certifications",
  "languages",
  "custom",
];

export function getText(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

export function getList(value) {
  return Array.isArray(value) ? value : [];
}

function getBulletText(value) {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : getText(item?.description, item?.responsibility, item?.achievement, item?.title)
      )
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export function extractLines(rawText) {
  const value = getText(rawText);
  if (!value) return [];
  return normalizeBulletLines(value);
}

function getRecordDescription(record) {
  return getText(
    record?.description,
    record?.summary,
    getBulletText(record?.responsibilities),
    getBulletText(record?.achievements),
    record?.details,
    record?.projectDescription,
    record?.achievement,
    record?.coursework ? `Relevant Coursework: ${record.coursework}` : ""
  );
}

function parseProficiencyScore(levelText) {
  const s = String(levelText || "").toLowerCase();
  if (/^[1-5]$/.test(s)) return Number(s);
  if (/(native|bilingual|fluent|c2|master|expert)/.test(s)) return 5;
  if (/(advanced|proficient|c1|upper)/.test(s)) return 4;
  if (/(intermediate|conversational|working|b1|b2)/.test(s)) return 3;
  if (/(basic|elementary|a2)/.test(s)) return 2;
  if (/(beginner|a1)/.test(s)) return 1;
  return null;
}

function getProfileLinks(profile) {
  const personal = profile?.personalInfo || {};
  const social = profile?.socialLinks || {};

  const wizardLinks = getList(profile?.portfolioLinks)
    .map((item) => ({
      label: getText(item?.customPlatform, item?.platform, "Portfolio"),
      url: safeExternalHref(item?.url) || getText(item?.url),
    }))
    .filter((item) => item.url);

  const legacyLinks = [
    { label: "LinkedIn", url: safeExternalHref(personal.linkedin || social.linkedin) },
    { label: "GitHub", url: safeExternalHref(personal.github || social.github) },
    { label: "Website", url: safeExternalHref(personal.portfolio || social.website) },
  ].filter((item) => item.url);

  const seen = new Set();
  return [...wizardLinks, ...legacyLinks].filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

function formatExperienceDates(item) {
  const start = formatResumeDate(getText(item?.startDate, item?.fromDate, item?.startYear, item?.from));
  const end =
    item?.currentlyWorking || item?.isCurrent
      ? "Present"
      : formatResumeDate(getText(item?.endDate, item?.toDate, item?.endYear, item?.to));
  return [start, end].filter(Boolean).join(" – ");
}

function formatEducationDates(item) {
  const start = formatResumeDate(getText(item?.startDate, item?.fromDate, item?.startYear));
  const end = item?.isCurrentlyStudying
    ? "Present"
    : formatResumeDate(getText(item?.graduationYear, item?.endDate, item?.year, item?.toDate));
  if (start && end) return `${start} – ${end}`;
  return end || start;
}

/**
 * Normalize Master Profile + Resume Studio overrides into strict dynamic view data.
 * Never invents or renders placeholder dummy data for missing sections.
 */
export function normalizeResumeData({ template = "enhancv-double-contour", profile = {}, customization = {}, resolvedPhoto = "", useDraftSummary = false }) {
  const templateId = resolveEnhancvTemplateId(template);
  const templateMeta = RESUME_TEMPLATES.find((t) => t.id === templateId) || RESUME_TEMPLATES[0];

  const personal = profile?.personalInfo || {};
  const hiddenIds = new Set(getList(customization.hiddenRecordIds));

  const fullName = getText(customization.contactName, personal.fullName);
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || fullName;
  const lastName = nameParts.slice(1).join(" ") || "";
  const initials = nameParts
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const headline = getText(
    customization.targetRole,
    customization.headline,
    profile?.professionalHeadline,
    personal.headline
  );
  const summary = useDraftSummary
    ? getText(profile?.professionalSummary)
    : cleanExtractionArtifacts(getText(customization.summary, profile?.professionalSummary));

  const email = getText(customization.contactEmail, personal.email);
  const phone = getText(customization.contactPhone, personal.mobile);
  const location = getText(
    customization.contactLocation,
    personal.location,
    [personal.city, personal.state, personal.country].filter(Boolean).join(", ")
  );
  const links = getProfileLinks(profile).map((l) => ({
    ...l,
    short: l.url.replace(/^https?:\/\//, "").replace(/\/$/, ""),
  }));

  const photoUrl =
    customization.showPhoto === false
      ? ""
      : resolvedPhoto || getText(personal.profilePhotoUrl, personal.photoUrl);

  const experiences = getList(profile?.workExperience)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `exp-${idx}`,
      role: capitalizeEntity(getText(item?.jobTitle, item?.position, item?.title)),
      company: capitalizeEntity(getText(item?.organization, item?.company, item?.companyName, item?.employer)),
      location: getText(item?.location),
      dates: formatExperienceDates(item),
      bullets: extractLines(getRecordDescription(item)),
      summaryParagraph: getText(item?.companySummary),
    }))
    .filter((item) => item.role || item.company);

  const education = getList(profile?.education)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `edu-${idx}`,
      degree: [
        cleanExtractionArtifacts(getText(item?.degree, item?.qualification, item?.course, item?.title)),
        cleanExtractionArtifacts(getText(item?.fieldOfStudy)),
      ]
        .filter(Boolean)
        .join(" — "),
      institution: capitalizeEntity(getText(item?.institution, item?.school, item?.university)),
      location: getText(item?.location),
      dates: formatEducationDates(item),
      gpa: cleanExtractionArtifacts(getText(item?.gpa, item?.cgpa, item?.grade, item?.percentage)),
      details: extractLines(getRecordDescription(item)),
    }))
    .filter((item) => item.degree || item.institution);

  const rawProfileSkills = [
    ...getList(profile?.technicalSkills),
    ...getList(profile?.softSkills),
  ];
  const profileSkillMap = new Map();
  rawProfileSkills.forEach((s) => {
    const label = typeof s === "string" ? s.trim() : getText(s?.skillName, s?.name, s?.skill, s?.title);
    if (label) {
      profileSkillMap.set(label.toLowerCase(), parseProficiencyScore(s?.proficiency || s?.level));
    }
  });

  const skillsFromCustom = String(customization.skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const skills = (
    skillsFromCustom.length > 0
      ? skillsFromCustom
      : Array.from(profileSkillMap.keys()).map((lower) => {
          const orig = rawProfileSkills.find(
            (s) => (typeof s === "string" ? s : getText(s?.skillName, s?.name, s?.skill, s?.title)).toLowerCase() === lower
          );
          return typeof orig === "string" ? orig.trim() : getText(orig?.skillName, orig?.name, orig?.skill, orig?.title);
        })
  ).map(name => ({
    name,
    level: profileSkillMap.get(name.toLowerCase()) ?? null,
  }));

  const technicalSkills = getList(profile?.technicalSkills)
    .map((s) => (typeof s === "string" ? s.trim() : getText(s?.skillName, s?.name, s?.skill)))
    .filter(Boolean);
  const softSkills = getList(profile?.softSkills)
    .map((s) => (typeof s === "string" ? s.trim() : getText(s?.skillName, s?.name, s?.skill)))
    .filter(Boolean);

  const projects = getList(profile?.projects)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `proj-${idx}`,
      title: capitalizeEntity(getText(item?.projectName, item?.name, item?.title)),
      role: getText(item?.role),
      technologies: getText(item?.technologies),
      dates: formatResumeDate(getText(item?.duration, item?.endDate)),
      url: getText(item?.url, item?.projectUrl),
      bullets: extractLines(getRecordDescription(item)),
    }))
    .filter((item) => item.title);

  const certifications = getList(profile?.certifications)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `cert-${idx}`,
      title: getText(item?.certificateName, item?.name, item?.certificationName, item?.title),
      issuer: getText(item?.issuingOrganization, item?.issuer, item?.organization),
      date: getText(item?.issueDate, item?.year),
    }))
    .filter((item) => item.title);

  const languages = getList(profile?.languages)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => {
      if (typeof item === "string") {
        return { id: `lang-${idx}`, name: item.trim(), levelText: "", score: 0 };
      }
      const name = getText(item?.language, item?.name);
      const levelText = getText(item?.overallProficiency, item?.proficiency, item?.level);
      return name ? { id: item?.id || `lang-${idx}`, name, levelText, score: levelText ? parseProficiencyScore(levelText) : 0 } : null;
    })
    .filter(Boolean);

  const achievements = [
    ...getList(profile?.achievements),
    ...getList(profile?.measurableAchievements),
  ]
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => {
      if (typeof item === "string") {
        return { id: `ach-${idx}`, title: item.trim(), description: "" };
      }
      return {
        id: item?.id || `ach-${idx}`,
        title: getText(item?.title, item?.achievement, item?.name, item?.metric),
        description: getText(item?.description, item?.impact, item?.details),
      };
    })
    .filter((item) => item.title || item.description);

  const volunteering = getList(profile?.volunteerExperience)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `vol-${idx}`,
      role: getText(item?.role, item?.title, item?.position),
      organization: getText(item?.organization, item?.cause),
      dates: formatExperienceDates(item),
      description: getText(item?.description),
    }))
    .filter((item) => item.role || item.organization);

  const publications = getList(profile?.publicationsResearch)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `pub-${idx}`,
      title: getText(item?.title, item?.paperTitle, item?.publicationTitle),
      venue: getText(item?.journal, item?.publisher, item?.venue),
      date: getText(item?.publicationDate, item?.year),
      description: getText(item?.description),
      url: getText(item?.url, item?.doi),
    }))
    .filter((item) => item.title);

  const references = getList(profile?.references)
    .filter((item) => !hiddenIds.has(item?.id))
    .map((item, idx) => ({
      id: item?.id || `ref-${idx}`,
      name: getText(item?.name, item?.fullName),
      role: getText(item?.title, item?.designation, item?.relationship),
      company: getText(item?.company, item?.organization),
      contact: getText(item?.email, item?.phone, item?.contact),
    }))
    .filter((item) => item.name);

  const customSections = [];
  if (getText(customization.customSectionTitle) && getText(customization.customSectionBody)) {
    customSections.push({
      id: "custom-editor",
      title: getText(customization.customSectionTitle),
      bullets: extractLines(customization.customSectionBody),
    });
  }
  getList(profile?.customResumeSections)
    .filter((item) => item?.includeInResume !== false && !hiddenIds.has(item?.id))
    .forEach((item, idx) => {
      if (getText(item?.content)) {
        customSections.push({
          id: item?.id || `custom-${idx}`,
          title: getText(item?.sectionTitle, "Additional Information"),
          bullets: extractLines(item?.content),
        });
      }
    });

  const visibleSections = Array.isArray(customization.visibleSections)
    ? customization.visibleSections
    : DEFAULT_SECTION_ORDER;
  const sectionOrder = Array.isArray(customization.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_SECTION_ORDER;

  const isVisible = (key) => visibleSections.includes(key);
  const accentColor = getText(customization.accentColor) || templateMeta.defaultAccent || "#2563eb";
  const fontPreset = FONT_PRESETS.find((f) => f.id === customization.fontStyle);
  const fontStack = fontPreset?.stack || FONT_PRESETS[0].stack;

  const separator =
    customization.contactSeparator === "pipe"
      ? " | "
      : customization.contactSeparator === "slash"
      ? " / "
      : " · ";

  const contactItems = [
    email && { kind: "email", label: email },
    phone && { kind: "phone", label: phone },
    ...links.slice(0, 1).map((l) => ({ kind: "link", label: l.short })),
    location && { kind: "location", label: location },
  ].filter(Boolean);

  return {
    templateId,
    templateMeta,
    fullName,
    firstName,
    lastName,
    initials,
    headline,
    summary,
    email,
    phone,
    location,
    links,
    contactItems,
    separator,
    photoUrl,
    experiences,
    education,
    skills,
    technicalSkills,
    softSkills,
    projects,
    certifications,
    languages,
    achievements,
    volunteering,
    publications,
    references,
    customSections,
    isVisible,
    sectionOrder,
    accentColor,
    fontStack,
    densityClass: `resume-density-${customization.density || "standard"}`,
    paperSizeClass: customization.paperSize === "letter" ? "resume-size-letter" : "resume-size-a4",
    showFooter: Boolean(customization.showFooter),
  };
}
