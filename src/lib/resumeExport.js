"use client";

import {
  RESUME_TEMPLATES,
  TWO_COLUMN_TEMPLATE_IDS,
  resolveEnhancvTemplateId,
} from "@/data/resumeTemplates";
import {
  buildCoverLetterDocxBytes,
  buildDocxFilename,
  buildResumeDocxBytes,
  DOCX_MIME,
} from "@/lib/exportDocx.mjs";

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
          : safeText(
              item?.description ||
                item?.responsibility ||
                item?.achievement ||
                item?.title
            )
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

const FONT_STACKS = {
  sans: "Inter, 'Segoe UI', Arial, Helvetica, sans-serif",
  classic: "Georgia, 'Times New Roman', serif",
  geometric: "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif",
  technical: "'Segoe UI', Arial, Helvetica, sans-serif",
};

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSectionHtml(sectionKey, { profile, customization, accent, hiddenIds, visible }) {
  if (!visible.has(sectionKey)) return "";

  const headingStyle = `font-size:10.5pt;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${accent};border-bottom:1.5px solid #cbd5e1;padding-bottom:3px;margin:14px 0 7px;`;

  if (sectionKey === "summary") {
    const summary = safeText(customization?.summary) || safeText(profile?.professionalSummary);
    if (!summary) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Professional Summary</h3>
        <p style="margin:0;font-size:10pt;line-height:1.55;color:#334155;">${escapeHtml(summary)}</p>
      </div>
    `;
  }

  if (sectionKey === "experience") {
    const items = getList(profile?.workExperience).filter((item) => !hiddenIds.has(item?.id));
    if (!items.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Work Experience</h3>
        ${items
          .map((item) => {
            const role = safeText(item.jobTitle || item.position || item.title);
            const company = safeText(item.company || item.organization);
            const dates = [
              safeText(item.startDate),
              item.isCurrent || item.currentlyWorking ? "Present" : safeText(item.endDate),
            ]
              .filter(Boolean)
              .join(" – ");
            const bullets = [
              ...getBulletLines(item.description),
              ...getBulletLines(item.responsibilities),
              ...getBulletLines(item.achievements),
            ];
            return `
              <div style="margin-bottom:10px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="font-size:10.5pt;font-weight:700;color:#0f172a;">${escapeHtml(role)}${company ? ` · <span style="font-weight:600;color:${accent};">${escapeHtml(company)}</span>` : ""}</td>
                    <td align="right" style="font-size:9pt;color:#64748b;white-space:nowrap;">${escapeHtml(dates)}</td>
                  </tr>
                </table>
                ${
                  bullets.length
                    ? `<ul style="margin:4px 0 0 16px;padding:0;font-size:9.8pt;line-height:1.5;color:#334155;">${bullets
                        .map((b) => `<li style="margin-bottom:2px;">${escapeHtml(b)}</li>`)
                        .join("")}</ul>`
                    : ""
                }
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  if (sectionKey === "skills") {
    const skills = String(customization?.skills || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!skills.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Core Skills</h3>
        <p style="margin:0;font-size:9.8pt;line-height:1.6;color:#1e293b;">${skills
          .map(
            (s) =>
              `<span style="display:inline-block;background:#eff6ff;color:#1e3a8a;border:1px solid #bfdbfe;padding:2px 7px;border-radius:4px;margin:2px 4px 2px 0;font-size:9pt;">${escapeHtml(s)}</span>`
          )
          .join(" ")}</p>
      </div>
    `;
  }

  if (sectionKey === "education") {
    const items = getList(profile?.education).filter((item) => !hiddenIds.has(item?.id));
    if (!items.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Education</h3>
        ${items
          .map((item) => {
            const degree = [safeText(item.degree || item.qualification), safeText(item.fieldOfStudy)]
              .filter(Boolean)
              .join(" — ");
            const inst = safeText(item.institution || item.school || item.university);
            const dates = [
              safeText(item.startDate),
              item.isCurrentlyStudying ? "Present" : safeText(item.graduationYear || item.endDate),
            ]
              .filter(Boolean)
              .join(" – ");
            return `
              <div style="margin-bottom:8px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="font-size:10pt;font-weight:700;color:#0f172a;">${escapeHtml(degree)}</td>
                    <td align="right" style="font-size:9pt;color:#64748b;">${escapeHtml(dates)}</td>
                  </tr>
                </table>
                ${inst ? `<p style="margin:2px 0 0;font-size:9.5pt;color:#475569;">${escapeHtml(inst)}</p>` : ""}
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  if (sectionKey === "projects") {
    const items = getList(profile?.projects).filter((item) => !hiddenIds.has(item?.id));
    if (!items.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Projects</h3>
        ${items
          .map((item) => {
            const title = safeText(item.projectName || item.name || item.title);
            const bullets = getBulletLines(item.description || item.summary);
            return `
              <div style="margin-bottom:8px;">
                <div style="font-size:10pt;font-weight:700;color:#0f172a;">${escapeHtml(title)}</div>
                ${
                  bullets.length
                    ? `<ul style="margin:3px 0 0 16px;padding:0;font-size:9.5pt;line-height:1.5;color:#334155;">${bullets
                        .map((b) => `<li style="margin-bottom:2px;">${escapeHtml(b)}</li>`)
                        .join("")}</ul>`
                    : ""
                }
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  if (sectionKey === "certifications") {
    const items = getList(profile?.certifications).filter((item) => !hiddenIds.has(item?.id));
    if (!items.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Certifications</h3>
        ${items
          .map((item) => {
            const title = safeText(item.certificateName || item.name || item.title);
            const issuer = safeText(item.issuingOrganization || item.issuer);
            return `<p style="margin:0 0 4px;font-size:9.8pt;color:#1e293b;"><strong>${escapeHtml(title)}</strong>${issuer ? ` · <span style="color:#475569;">${escapeHtml(issuer)}</span>` : ""}</p>`;
          })
          .join("")}
      </div>
    `;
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
    if (!langs.length) return "";
    return `
      <div>
        <h3 style="${headingStyle}">Languages</h3>
        <p style="margin:0;font-size:9.8pt;color:#334155;">${escapeHtml(langs.join(" · "))}</p>
      </div>
    `;
  }

  if (sectionKey === "custom") {
    const blocks = [];
    if (safeText(customization?.customSectionTitle) && safeText(customization?.customSectionBody)) {
      blocks.push(`
        <div>
          <h3 style="${headingStyle}">${escapeHtml(customization.customSectionTitle)}</h3>
          <p style="margin:0;font-size:9.8pt;line-height:1.55;color:#334155;">${escapeHtml(customization.customSectionBody)}</p>
        </div>
      `);
    }
    const profileCustoms = getList(profile?.customResumeSections).filter(
      (item) => item?.includeInResume !== false && !hiddenIds.has(item?.id)
    );
    profileCustoms.forEach((item) => {
      blocks.push(`
        <div>
          <h3 style="${headingStyle}">${escapeHtml(item.sectionTitle || "Additional Section")}</h3>
          <p style="margin:0;font-size:9.8pt;line-height:1.55;color:#334155;">${escapeHtml(item.content)}</p>
        </div>
      `);
    });
    return blocks.join("");
  }

  return "";
}

/**
 * Extract structured plain text from resume data for internal ATS diagnostics.
 */
export function buildResumePlainText({ title, profile, customization }) {
  const info = profile?.personalInfo || {};
  const lines = [];

  lines.push(safeText(customization?.contactName) || safeText(info.fullName) || safeText(title) || "Your Name");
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

  const hiddenIds = new Set(customization?.hiddenRecordIds || []);
  const visible = new Set(
    Array.isArray(customization?.visibleSections)
      ? customization.visibleSections
      : DEFAULT_ORDER
  );
  const order = Array.isArray(customization?.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_ORDER;

  order.forEach((sectionKey) => {
    if (!visible.has(sectionKey)) return;

    if (sectionKey === "summary") {
      const summary = safeText(customization?.summary) || safeText(profile?.professionalSummary);
      if (summary) lines.push("PROFESSIONAL SUMMARY", summary);
    }

    if (sectionKey === "experience") {
      getList(profile?.workExperience)
        .filter((item) => !hiddenIds.has(item?.id))
        .forEach((item) => {
          const role = safeText(item.jobTitle || item.position || item.title);
          const company = safeText(item.company || item.organization);
          lines.push(`${role}${company ? ` | ${company}` : ""}`);
          [
            ...getBulletLines(item.description),
            ...getBulletLines(item.responsibilities),
            ...getBulletLines(item.achievements),
          ].forEach((b) => lines.push(b));
        });
    }

    if (sectionKey === "skills") {
      const skills = String(customization?.skills || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (skills.length) lines.push("SKILLS", skills.join(", "));
    }

    if (sectionKey === "education") {
      getList(profile?.education)
        .filter((item) => !hiddenIds.has(item?.id))
        .forEach((item) => {
          const degree = [safeText(item.degree || item.qualification), safeText(item.fieldOfStudy)]
            .filter(Boolean)
            .join(" - ");
          const inst = safeText(item.institution || item.school || item.university);
          lines.push(`${degree}${inst ? ` | ${inst}` : ""}`);
        });
    }

    if (sectionKey === "projects") {
      getList(profile?.projects)
        .filter((item) => !hiddenIds.has(item?.id))
        .forEach((item) => {
          lines.push(safeText(item.projectName || item.name || item.title));
          getBulletLines(item.description || item.summary).forEach((b) => lines.push(b));
        });
    }

    if (sectionKey === "certifications") {
      getList(profile?.certifications)
        .filter((item) => !hiddenIds.has(item?.id))
        .forEach((item) => {
          lines.push(safeText(item.certificateName || item.name || item.title));
        });
    }

    if (sectionKey === "languages") {
      const langs = getList(profile?.languages)
        .filter((item) => !hiddenIds.has(item?.id))
        .map((item) => (typeof item === "string" ? item : safeText(item?.language || item?.name)))
        .filter(Boolean);
      if (langs.length) lines.push("LANGUAGES", langs.join(", "));
    }

    if (sectionKey === "custom") {
      if (safeText(customization?.customSectionTitle) && safeText(customization?.customSectionBody)) {
        lines.push(safeText(customization.customSectionTitle), safeText(customization.customSectionBody));
      }
      getList(profile?.customResumeSections)
        .filter((item) => item?.includeInResume !== false && !hiddenIds.has(item?.id))
        .forEach((item) => lines.push(safeText(item.sectionTitle), safeText(item.content)));
    }
  });

  return lines.filter(Boolean).join("\n").trim();
}

/**
 * Generate a Word (.doc) document matching the live resume preview structure:
 * same header banner, font family, accent color, visible sections, and 1- or 2-column layout.
 */
export function downloadResumeDoc({ title, profile, customization, selectedTemplate = "enhancv-double-contour", useDraftSummary = false }) {
  const tplId = resolveEnhancvTemplateId(selectedTemplate);
  const tplMeta = RESUME_TEMPLATES.find((t) => t.id === tplId);
  const info = profile?.personalInfo || {};
  const fullName = safeText(customization?.contactName) || safeText(info.fullName) || "Your Name";
  const headline =
    safeText(customization?.targetRole) ||
    safeText(customization?.headline) ||
    safeText(profile?.professionalHeadline);
  const sepMap = { dot: " · ", pipe: " | ", slash: " / " };
  const sep = sepMap[customization?.contactSeparator] || " · ";
  const contact = [
    safeText(customization?.contactEmail) || safeText(info.email),
    safeText(customization?.contactPhone) || safeText(info.mobile),
    safeText(customization?.contactLocation) || safeText(info.location),
  ]
    .filter(Boolean)
    .join(sep);

  const accent = safeText(customization?.accentColor) || tplMeta?.defaultAccent || "#1d4ed8";
  const fontStack = FONT_STACKS[customization?.fontStyle] || FONT_STACKS.sans;
  const hiddenIds = new Set(customization?.hiddenRecordIds || []);
  const visible = new Set(
    Array.isArray(customization?.visibleSections)
      ? customization.visibleSections
      : DEFAULT_ORDER
  );
  const order = Array.isArray(customization?.sectionOrder)
    ? customization.sectionOrder
    : DEFAULT_ORDER;

  const isTwoCol = TWO_COLUMN_TEMPLATE_IDS.includes(tplId);
  const isBannerHeader = ["enhancv-modern-cyan-banner", "enhancv-navy-top-banner"].includes(tplId);
  const isDarkSidebar = ["enhancv-executive-navy-sidebar", "enhancv-slate-sidebar-right", "enhancv-dark-sidebar-left"].includes(tplId);
  const headerHtml = isBannerHeader
    ? `
      <div style="background:${accent};color:#ffffff;padding:18px 20px;border-radius:6px;margin-bottom:16px;">
        <h1 style="margin:0 0 4px;font-size:21pt;font-weight:800;color:#ffffff;">${escapeHtml(fullName)}</h1>
        ${headline ? `<p style="margin:0 0 6px;font-size:11pt;color:#dbeafe;font-weight:600;">${escapeHtml(headline)}</p>` : ""}
        ${contact ? `<p style="margin:0;font-size:9pt;color:#eff6ff;">${escapeHtml(contact)}</p>` : ""}
      </div>
    `
    : `
      <div style="border-bottom:2px solid ${accent};padding-bottom:12px;margin-bottom:16px;">
        <h1 style="margin:0 0 4px;font-size:21pt;font-weight:800;color:#0f172a;">${escapeHtml(fullName)}</h1>
        ${headline ? `<p style="margin:0 0 5px;font-size:11pt;color:${accent};font-weight:600;">${escapeHtml(headline)}</p>` : ""}
        ${contact ? `<p style="margin:0;font-size:9pt;color:#475569;">${escapeHtml(contact)}</p>` : ""}
      </div>
    `;

  let bodyHtml = "";
  if (isTwoCol) {
    const sidebarKeys = new Set(["skills", "education", "languages", "certifications"]);
    const sidebarParts = [];
    if (contact) {
      sidebarParts.push(`
        <div>
          <h3 style="font-size:9.5pt;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:${accent};border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin:0 0 6px;">Contact</h3>
          <p style="margin:0 0 10px;font-size:9pt;line-height:1.5;color:#334155;">${escapeHtml(contact)}</p>
        </div>
      `);
    }
    order
      .filter((k) => sidebarKeys.has(k))
      .forEach((key) => {
        const html = buildSectionHtml(key, { profile, customization, accent, hiddenIds, visible });
        if (html) sidebarParts.push(html);
      });

    const mainParts = order
      .filter((k) => !sidebarKeys.has(k))
      .map((key) => buildSectionHtml(key, { profile, customization, accent, hiddenIds, visible }))
      .filter(Boolean);

    const sidebarCellBg = isDarkSidebar ? accent : "#eff6ff";
    const sidebarCellColor = isDarkSidebar ? "#ffffff" : "#1e293b";
    const sidebarCell = `<td width="34%" valign="top" style="background:${sidebarCellBg};color:${sidebarCellColor};padding:14px 16px;border-radius:4px;">${sidebarParts.join("")}</td>`;
    const spacerCell = `<td width="3%"></td>`;
    const mainCell = `<td width="63%" valign="top">${mainParts.join("")}</td>`;
    const sidebarRight = tplMeta?.sidebarSide === "right";

    bodyHtml = `
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
        <tr>${sidebarRight ? `${mainCell}${spacerCell}${sidebarCell}` : `${sidebarCell}${spacerCell}${mainCell}`}</tr>
      </table>
    `;
  } else {
    bodyHtml = order
      .map((key) => buildSectionHtml(key, { profile, customization, accent, hiddenIds, visible }))
      .filter(Boolean)
      .join("");
  }

  const papers = (profile?.publicationsResearch || []).filter(item => item.title && !hiddenIds.has(item.id));
  if (papers.length) {
    bodyHtml += "<h2>Publications and research</h2>" + papers.map(item =>
      `<p><strong>${escapeHtml(item.title)}</strong><br/>${[item.publisher, item.publicationDate, item.description, item.url].filter(Boolean).map(value => escapeHtml(String(value))).join("<br/>")}</p>`
    ).join("");
  }
  const pageSizeRule = customization?.paperSize === "letter" ? "8.5in 11in" : "A4 portrait";
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title || fullName)}</title>
<style>
  @page { size: ${pageSizeRule}; margin: 14mm; }
  body { font-family: ${fontStack}; color: #1e293b; margin: 0; padding: 0; }
</style>
</head>
<body>
  ${headerHtml}
  ${bodyHtml}
</body>
</html>`;

  const bytes = buildResumeDocxBytes({ profile, customization, title, selectedTemplate:tplId, useDraftSummary });
  const candidateName = safeText(customization?.contactName) || safeText(info.fullName) || title || "CareerSphere";
  triggerDownload(
    buildDocxFilename(candidateName, "resume"),
    bytes,
    DOCX_MIME
  );
}

/**
 * Generate a Word (.doc) cover letter matching CoverLetterSheet live preview styling.
 */
export function downloadCoverLetterDoc({ letter, profile, todayStr }) {
  const personal = profile?.personalInfo || {};
  const fullName = safeText(personal.fullName) || "Your Name";
  const headline = safeText(profile?.professionalHeadline) || safeText(letter?.jobTitle) || "Professional";
  const contactLine = [personal.email, personal.mobile, personal.location].filter(Boolean).join(" · ");
  const accent = safeText(letter?.accentColor) || "#1d4ed8";
  const tpl = letter?.template || "classic";
  const isBanner = tpl === "executive" || tpl === "modern";

  const headerHtml = isBanner
    ? `
      <div style="background:${accent};color:#ffffff;padding:18px 20px;border-radius:6px;margin-bottom:20px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td>
              <h1 style="margin:0 0 3px;font-size:19pt;color:#ffffff;">${escapeHtml(fullName)}</h1>
              <p style="margin:0 0 4px;font-size:10.5pt;color:#dbeafe;">${escapeHtml(headline)}</p>
              ${contactLine ? `<p style="margin:0;font-size:9pt;color:#eff6ff;">${escapeHtml(contactLine)}</p>` : ""}
            </td>
            <td align="right" valign="top" style="font-size:9.5pt;color:#e0e7ff;">${escapeHtml(todayStr || "")}</td>
          </tr>
        </table>
      </div>
    `
    : `
      <div style="border-bottom:2px solid ${accent};padding-bottom:12px;margin-bottom:20px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td>
              <h1 style="margin:0 0 3px;font-size:19pt;color:#0f172a;">${escapeHtml(fullName)}</h1>
              <p style="margin:0 0 4px;font-size:10.5pt;color:${accent};font-weight:600;">${escapeHtml(headline)}</p>
              ${contactLine ? `<p style="margin:0;font-size:9pt;color:#475569;">${escapeHtml(contactLine)}</p>` : ""}
            </td>
            <td align="right" valign="top" style="font-size:9.5pt;color:#64748b;">${escapeHtml(todayStr || "")}</td>
          </tr>
        </table>
      </div>
    `;

  const bodyParas = String(letter?.body || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 11px;font-size:10.5pt;line-height:1.65;color:#1e293b;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(letter?.title || "Cover Letter")}</title>
<style>
  @page { size: A4 portrait; margin: 18mm; }
  body { font-family: ${tpl === "classic" ? "Georgia, 'Times New Roman', serif" : "Inter, 'Segoe UI', Arial, sans-serif"}; color: #1e293b; margin: 0; padding: 0; }
</style>
</head>
<body>
  ${headerHtml}
  <div style="margin-bottom:16px;font-size:10.5pt;color:#334155;">
    <p style="margin:0 0 2px;font-weight:700;color:#0f172a;">${escapeHtml(letter?.recipientName || "Hiring Manager")}</p>
    ${letter?.companyName ? `<p style="margin:0 0 2px;">${escapeHtml(letter.companyName)}</p>` : ""}
    ${letter?.jobTitle ? `<p style="margin:4px 0 0;font-weight:700;color:${accent};">Re: Application for ${escapeHtml(letter.jobTitle)}</p>` : ""}
  </div>
  <p style="margin:0 0 12px;font-size:10.5pt;color:#0f172a;">${escapeHtml(letter?.salutation || "Dear Hiring Manager,")}</p>
  ${letter?.opening ? `<p style="margin:0 0 11px;font-size:10.5pt;line-height:1.65;color:#1e293b;">${escapeHtml(letter.opening)}</p>` : ""}
  ${bodyParas}
  ${letter?.closing ? `<p style="margin:0 0 16px;font-size:10.5pt;line-height:1.65;color:#1e293b;">${escapeHtml(letter.closing)}</p>` : ""}
  <div style="margin-top:18px;font-size:10.5pt;">
    <p style="margin:0 0 6px;color:#334155;">${escapeHtml(letter?.signOff || "Sincerely,")}</p>
    <p style="margin:0;font-weight:700;color:#0f172a;">${escapeHtml(fullName)}</p>
  </div>
</body>
</html>`;

  const bytes = buildCoverLetterDocxBytes({
    letter: {
      ...letter,
      date: todayStr || letter?.date,
      body: [letter?.salutation || "Dear Hiring Manager,", letter?.opening, letter?.body, letter?.closing, `${letter?.signOff || "Sincerely,"}\n${fullName}`]
        .filter(Boolean)
        .join("\n\n"),
    },
    profile,
  });
  triggerDownload(
    buildDocxFilename(fullName, "cover-letter"),
    bytes,
    DOCX_MIME
  );
}
