"use client";

function safeText(value) {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function getList(value) {
  return Array.isArray(value) ? value : [];
}

function getBulletLines(value) {
  if (!value) return [];
  if (typeof value === "string") {
    return value
      .split(/\r?\n+/)
      .map((line) => line.replace(/^\s*[•\-–*]\s*/, "").trim())
      .filter(Boolean);
  }
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : safeText(item?.description || item?.responsibility || item?.achievement || item?.title)
      )
      .filter(Boolean);
  }
  return [];
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function toSafeFilename(title, ext) {
  const base =
    String(title || "careersphere-resume")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "careersphere-resume";
  return `${base}.${ext}`;
}

const DEFAULT_ORDER = [
  "summary",
  "experience",
  "skills",
  "education",
  "projects",
  "certifications",
  "languages",
  "custom",
];

export function buildResumePlainText({ title, profile, customization }) {
  const info = profile?.personalInfo || {};
  const lines = [];

  lines.push(safeText(customization?.contactName) || safeText(info.fullName) || "Your Name");
  const headline =
    safeText(customization?.targetRole) ||
    safeText(customization?.headline) ||
    safeText(profile?.professionalHeadline);
  if (headline) lines.push(headline);

  const contact = [
    safeText(customization?.contactEmail) || safeText(info.email),
    safeText(customization?.contactPhone) || safeText(info.mobile),
    safeText(customization?.contactLocation) || safeText(info.location),
  ]
    .filter(Boolean)
    .join(" | ");
  if (contact) lines.push(contact);

  lines.push("");

  const hiddenIds = new Set(customization?.hiddenRecordIds || []);
  const visible = new Set(
    Array.isArray(customization?.visibleSections)
      ? customization.visibleSections
      : DEFAULT_ORDER
  );
  const order = Array.isArray(customization?.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_ORDER;

  const appendSection = (sectionKey) => {
    if (!visible.has(sectionKey)) return;

    if (sectionKey === "summary" && safeText(customization?.summary)) {
      lines.push("PROFESSIONAL SUMMARY");
      lines.push("-".repeat(40));
      lines.push(safeText(customization.summary));
      lines.push("");
    }

    if (sectionKey === "experience") {
      const experiences = getList(profile?.workExperience).filter(
        (item) => !hiddenIds.has(item?.id)
      );
      if (experiences.length === 0) return;
      lines.push("WORK EXPERIENCE");
      lines.push("-".repeat(40));
      experiences.forEach((item) => {
        const role = safeText(item.jobTitle || item.position || item.title);
        const company = safeText(item.company || item.organization);
        const dates = [
          safeText(item.startDate),
          item.isCurrent || item.currentlyWorking ? "Present" : safeText(item.endDate),
        ]
          .filter(Boolean)
          .join(" - ");
        lines.push(`${role}${company ? ` | ${company}` : ""}${dates ? ` (${dates})` : ""}`);
        const bullets = [
          ...getBulletLines(item.description),
          ...getBulletLines(item.responsibilities),
          ...getBulletLines(item.achievements),
        ];
        bullets.forEach((b) => lines.push(`• ${b}`));
        lines.push("");
      });
    }

    if (sectionKey === "education") {
      const education = getList(profile?.education).filter(
        (item) => !hiddenIds.has(item?.id)
      );
      if (education.length === 0) return;
      lines.push("EDUCATION");
      lines.push("-".repeat(40));
      education.forEach((item) => {
        const degree = [safeText(item.degree), safeText(item.fieldOfStudy)]
          .filter(Boolean)
          .join(" - ");
        const inst = safeText(item.institution || item.school);
        const dates = [
          safeText(item.startDate),
          item.isCurrentlyStudying ? "Present" : safeText(item.graduationYear || item.endDate),
        ]
          .filter(Boolean)
          .join(" - ");
        lines.push(`${degree}${inst ? ` | ${inst}` : ""}${dates ? ` (${dates})` : ""}`);
      });
      lines.push("");
    }

    if (sectionKey === "skills") {
      const skills = String(customization?.skills || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (skills.length === 0) return;
      lines.push("SKILLS");
      lines.push("-".repeat(40));
      lines.push(skills.join(", "));
      lines.push("");
    }

    if (sectionKey === "projects") {
      const projects = getList(profile?.projects).filter(
        (item) => !hiddenIds.has(item?.id)
      );
      if (projects.length === 0) return;
      lines.push("PROJECTS");
      lines.push("-".repeat(40));
      projects.forEach((item) => {
        lines.push(safeText(item.projectName || item.name || item.title));
        getBulletLines(item.description).forEach((b) => lines.push(`• ${b}`));
        lines.push("");
      });
    }

    if (sectionKey === "certifications") {
      const certs = getList(profile?.certifications).filter(
        (item) => !hiddenIds.has(item?.id)
      );
      if (certs.length === 0) return;
      lines.push("CERTIFICATIONS");
      lines.push("-".repeat(40));
      certs.forEach((item) => {
        const certTitle = safeText(item.certificateName || item.name || item.title);
        const issuer = safeText(item.issuingOrganization || item.issuer);
        lines.push(`${certTitle}${issuer ? ` | ${issuer}` : ""}`);
      });
      lines.push("");
    }

    if (sectionKey === "languages") {
      const langs = getList(profile?.languages)
        .filter((item) => !hiddenIds.has(item?.id))
        .map((item) => {
          if (typeof item === "string") return item.trim();
          const lang = safeText(item?.language || item?.name);
          const lvl = safeText(item?.overallProficiency || item?.proficiency);
          return lang ? (lvl ? `${lang} (${lvl})` : lang) : "";
        })
        .filter(Boolean);
      if (langs.length === 0) return;
      lines.push("LANGUAGES");
      lines.push("-".repeat(40));
      lines.push(langs.join(", "));
      lines.push("");
    }

    if (sectionKey === "custom") {
      if (safeText(customization?.customSectionTitle) && safeText(customization?.customSectionBody)) {
        lines.push(safeText(customization.customSectionTitle).toUpperCase());
        lines.push("-".repeat(40));
        lines.push(safeText(customization.customSectionBody));
        lines.push("");
      }
      const profileCustoms = getList(profile?.customResumeSections).filter(
        (item) => item?.includeInResume !== false && !hiddenIds.has(item?.id)
      );
      profileCustoms.forEach((item) => {
        lines.push(safeText(item.sectionTitle || "Additional Section").toUpperCase());
        lines.push("-".repeat(40));
        lines.push(safeText(item.content));
        lines.push("");
      });
    }
  };

  order.forEach(appendSection);

  return lines.join("\n").trim();
}

export function downloadResumeTxt(args) {
  const text = buildResumePlainText(args);
  triggerDownload(toSafeFilename(args.title, "txt"), text, "text/plain;charset=utf-8");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function downloadResumeDoc({ title, profile, customization }) {
  const plain = buildResumePlainText({ title, profile, customization });
  const paragraphs = plain
    .split("\n")
    .map((line) => `<p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:11pt;">${escapeHtml(line) || "&nbsp;"}</p>`)
    .join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(
    title || "Resume"
  )}</title></head><body>${paragraphs}</body></html>`;

  triggerDownload(
    toSafeFilename(title, "doc"),
    html,
    "application/msword;charset=utf-8"
  );
}
