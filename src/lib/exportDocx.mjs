import { sections, content, styleFor } from "../app/focus/studio.mjs";
import {
  capitalizeEntity,
  cleanExtractionArtifacts,
  formatResumeDate,
  normalizeBulletLines,
} from "./resumeNormalizer.mjs";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function xmlEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Build a valid Store-mode (method 0) ZIP archive as Uint8Array.
 */
export function buildZipArchive(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === "string" ? encoder.encode(file.content) : file.content;
    const sum = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local header signature
    lv.setUint16(4, 20, true); // Version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression: Store (0)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, sum, true); // CRC-32
    lv.setUint32(18, dataBytes.length, true); // Compressed size
    lv.setUint32(22, dataBytes.length, true); // Uncompressed size
    lv.setUint16(26, nameBytes.length, true); // Filename length
    lv.setUint16(28, 0, true); // Extra length
    local.set(nameBytes, 30);

    localParts.push(local, dataBytes);

    // Central directory header (46 bytes + filename)
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central header signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Compression: Store
    cv.setUint16(12, 0, true); // Mod time
    cv.setUint16(14, 0x5421, true); // Mod date
    cv.setUint32(16, sum, true); // CRC-32
    cv.setUint32(20, dataBytes.length, true); // Compressed size
    cv.setUint32(24, dataBytes.length, true); // Uncompressed size
    cv.setUint16(28, nameBytes.length, true); // Filename length
    cv.setUint16(30, 0, true); // Extra length
    cv.setUint16(32, 0, true); // Comment length
    cv.setUint16(34, 0, true); // Disk start
    cv.setUint16(36, 0, true); // Internal attrs
    cv.setUint32(38, 0, true); // External attrs
    cv.setUint32(42, offset, true); // Relative offset of local header
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  archive.set(eocd, pos);
  return archive;
}

function pXml(text, opts = {}) {
  const { bold = false, italic = false, size = 21, color = "1E293B", spaceBefore = 0, spaceAfter = 80, borderBottom = false } = opts;
  const pBdr = borderBottom
    ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="CBD5E1"/></w:pBdr>`
    : "";
  const rPr = [
    `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>`,
    bold ? `<w:b/>` : "",
    italic ? `<w:i/>` : "",
    `<w:color w:val="${color}"/>`,
    `<w:sz w:val="${size}"/>`,
  ].join("");
  return `<w:p><w:pPr><w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}"/>${pBdr}</w:pPr><w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function wrapDocxPackage(bodyXml) {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="21"/></w:rPr>
  </w:style>
</w:styles>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return buildZipArchive([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "word/_rels/document.xml.rels", content: docRels },
    { name: "word/styles.xml", content: styles },
    { name: "word/document.xml", content: documentXml },
  ]);
}

export function buildDocxFilename(name, kind = "resume") {
  const prefix = String(name || "CareerSphere")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 60) || "CareerSphere";
  if (kind === "cover-letter") return `${prefix}_Cover_Letter.docx`;
  if (kind === "cv") return `${prefix}_CV.docx`;
  return `${prefix}_Resume.docx`;
}

export function buildResumeDocxBytes({ profile = {}, customization = {}, title = "", selectedTemplate, useDraftSummary = false }) {
  const personal = profile?.personalInfo || {};
  const fullName = String(customization?.contactName || personal.fullName || title || "Candidate").trim();
  const headline = String(customization?.targetRole || customization?.headline || profile?.professionalHeadline || "").trim();
  const location = [personal.city, personal.state, personal.country].filter(Boolean).join(", ") || personal.location || "";
  const contact = [personal.email, personal.mobile, location].filter(Boolean).join("  |  ");

  const blocks = [];
  blocks.push(pXml(fullName, { bold: true, size: 36, color: "0F172A", spaceAfter: 40 }));
  if (headline) blocks.push(pXml(headline, { bold: true, size: 22, color: "2563EB", spaceAfter: 40 }));
  if (contact) blocks.push(pXml(contact, { size: 19, color: "475569", spaceAfter: 140 }));

  if (selectedTemplate && customization.studio) {
    const design = {...styleFor(selectedTemplate, customization),...customization};
    const links = Object.values(profile.socialLinks || {}).filter(v=>typeof v==="string" && v.trim());
    if (links.length) blocks.push(pXml(links.join("  ·  "), {size:19}));
    for (const section of sections(selectedTemplate,profile,design)) {
      if (section.hidden) continue;
      const rows = content(profile,section.key,design);
      if (!rows.length) continue;
      blocks.push(pXml(section.title,{bold:true,size:22,borderBottom:true,spaceBefore:120}));
      for (const row of rows) blocks.push(pXml(row.text,{bold:row.kind==="record",size:row.kind==="record"?21:20,spaceAfter:40}));
    }
    return wrapDocxPackage(blocks.join("\n"));
  }

  const summary = useDraftSummary
    ? String(profile.professionalSummary || "").trim()
    : cleanExtractionArtifacts(customization?.summary || profile?.professionalSummary || "");
  if (summary) {
    blocks.push(pXml("PROFESSIONAL SUMMARY", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    blocks.push(pXml(summary, { size: 20, spaceAfter: 100 }));
  }

  const expList = Array.isArray(profile?.workExperience) ? profile.workExperience.filter((x) => x && !x.isDeleted && x.includeInResume !== false) : [];
  if (expList.length) {
    blocks.push(pXml("EXPERIENCE", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    for (const item of expList) {
      const role = capitalizeEntity(item.jobTitle || item.title || "");
      const company = capitalizeEntity(item.company || item.organization || "");
      const dates = [formatResumeDate(item.startDate), item.isCurrent ? "Present" : formatResumeDate(item.endDate)].filter(Boolean).join(" – ");
      blocks.push(pXml([role, company].filter(Boolean).join(" — "), { bold: true, size: 21, color: "0F172A", spaceAfter: 20 }));
      if (dates || item.location) {
        blocks.push(pXml([dates, item.location].filter(Boolean).join("  |  "), { italic: true, size: 19, color: "64748B", spaceAfter: 40 }));
      }
      for (const bullet of normalizeBulletLines(item.responsibilities || item.achievements || item.description || "")) {
        blocks.push(pXml(`•  ${bullet}`, { size: 20, spaceAfter: 35 }));
      }
    }
  }

  const eduList = Array.isArray(profile?.education) ? profile.education.filter((x) => x && !x.isDeleted && x.includeInResume !== false) : [];
  if (eduList.length) {
    blocks.push(pXml("EDUCATION", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    for (const edu of eduList) {
      const degree = [cleanExtractionArtifacts(edu.degree), cleanExtractionArtifacts(edu.fieldOfStudy)].filter(Boolean).join(" — ");
      const inst = capitalizeEntity(edu.institution || edu.school || "");
      const dates = [formatResumeDate(edu.startDate), edu.isCurrentlyStudying ? "Present" : formatResumeDate(edu.graduationYear || edu.endDate)].filter(Boolean).join(" – ");
      const rawGrade = cleanExtractionArtifacts(edu.cgpa || edu.gpa || edu.grade || "");
      const gradeLabel = rawGrade ? (/^(?:cgpa|gpa|grade)/i.test(rawGrade) ? rawGrade : `CGPA: ${rawGrade}`) : "";
      blocks.push(pXml([degree, inst].filter(Boolean).join(" — "), { bold: true, size: 21, color: "0F172A", spaceAfter: 20 }));
      if (dates || gradeLabel) blocks.push(pXml([dates, gradeLabel].filter(Boolean).join("  |  "), { size: 19, color: "64748B", spaceAfter: 60 }));
    }
  }

  const skills = (Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [])
    .map((s) => (typeof s === "string" ? s : s?.skillName || s?.name || ""))
    .filter(Boolean);
  if (skills.length) {
    blocks.push(pXml("SKILLS", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    blocks.push(pXml(skills.join("  ·  "), { size: 20, spaceAfter: 80 }));
  }

  const projects = Array.isArray(profile?.projects) ? profile.projects.filter((x) => x && !x.isDeleted && x.includeInResume !== false) : [];
  if (projects.length) {
    blocks.push(pXml("PROJECTS", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    for (const proj of projects) {
      blocks.push(pXml(capitalizeEntity(proj.projectName || proj.title || ""), { bold: true, size: 21, color: "0F172A", spaceAfter: 20 }));
      if (proj.technologies) blocks.push(pXml(proj.technologies, { italic: true, size: 19, color: "64748B", spaceAfter: 30 }));
      for (const bullet of normalizeBulletLines(proj.description || proj.details || "")) {
        blocks.push(pXml(`•  ${bullet}`, { size: 20, spaceAfter: 35 }));
      }
    }
  }

  const langs = (Array.isArray(profile?.languages) ? profile.languages : [])
    .map((l) => (typeof l === "string" ? l : [l?.language, l?.overallProficiency].filter(Boolean).join(" — ")))
    .filter(Boolean);
  if (langs.length) {
    blocks.push(pXml("LANGUAGES", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    blocks.push(pXml(langs.join("  ·  "), { size: 20, spaceAfter: 60 }));
  }

  return wrapDocxPackage(blocks.join("\n    "));
}

export function buildCoverLetterDocxBytes({ letter = {}, profile = {} }) {
  const personal = profile?.personalInfo || letter?.snapshot?.personalInfo || {};
  const fullName = String(letter?.senderName || personal.fullName || "Candidate").trim();
  const contact = [letter?.senderEmail || personal.email, letter?.senderPhone || personal.mobile, letter?.senderLocation || personal.location].filter(Boolean).join("  |  ");

  const blocks = [];
  blocks.push(pXml(fullName, { bold: true, size: 32, color: "0F172A", spaceAfter: 40 }));
  if (contact) blocks.push(pXml(contact, { size: 19, color: "475569", spaceAfter: 160 }));

  const dateLine = letter?.date || new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  blocks.push(pXml(dateLine, { size: 20, color: "334155", spaceAfter: 120 }));

  if (letter?.recipientName || letter?.companyName) {
    blocks.push(pXml([letter.recipientName || "Hiring Manager", letter.companyName].filter(Boolean).join("\n"), { bold: true, size: 20, spaceAfter: 120 }));
  }

  const opening = String(letter?.opening || "").trim();
  const body = String(letter?.body || "").trim();
  const closing = String(letter?.closing || "").trim();
  const combined = [opening, body, closing].filter(Boolean).join("\n\n");
  for (const para of combined.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
    blocks.push(pXml(para, { size: 21, color: "1E293B", spaceAfter: 110 }));
  }

  if (letter?.signOff) {
    blocks.push(pXml(letter.signOff, { size: 21, color: "1E293B", spaceBefore: 80, spaceAfter: 40 }));
    blocks.push(pXml(fullName, { bold: true, size: 21, color: "0F172A", spaceAfter: 40 }));
  }

  return wrapDocxPackage(blocks.join("\n    "));
}

export function buildApplicationPacketDocxBytes({ application = {}, profile = {}, attachedResume = null, attachedLetter = null }) {
  const personal = profile?.personalInfo || {};
  const blocks = [];
  const title = application.jobTitle || application.title || "Job Application";
  const company = application.company || "";

  blocks.push(pXml(title, { bold: true, size: 32, color: "0F172A", spaceAfter: 30 }));
  blocks.push(pXml([company, application.location, application.employmentType].filter(Boolean).join("  |  ") || "Application Summary", { size: 21, color: "1E3A8A", spaceAfter: 120 }));

  blocks.push(pXml("APPLICATION DETAILS", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 80, spaceAfter: 60, borderBottom: true }));
  const details = [
    ["Candidate", personal.fullName],
    ["Application ID", application.id],
    ["Status", application.status],
    ["Saved Date", application.createdAt || application.savedAt],
    ["Applied Date", application.appliedAt],
    ["Last Updated", application.updatedAt],
    ["Job URL", application.jobUrl || application.applyUrl],
  ].filter(([, v]) => Boolean(v));
  for (const [k, v] of details) {
    blocks.push(pXml(`${k}: ${String(v)}`, { size: 20, spaceAfter: 35 }));
  }

  if (application.description) {
    blocks.push(pXml("JOB DESCRIPTION", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    for (const para of String(application.description).split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
      blocks.push(pXml(para, { size: 20, spaceAfter: 60 }));
    }
  }

  if (application.notes) {
    blocks.push(pXml("APPLICATION NOTES", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 120, spaceAfter: 60, borderBottom: true }));
    blocks.push(pXml(String(application.notes), { size: 20, spaceAfter: 60 }));
  }

  if (attachedResume) {
    blocks.push(pXml("APPENDIX A — ATTACHED RESUME", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 160, spaceAfter: 60, borderBottom: true }));
    blocks.push(pXml(attachedResume.title || "Resume", { bold: true, size: 21, spaceAfter: 40 }));
    const resSummary = attachedResume.snapshot?.professionalSummary || attachedResume.customization?.summary || "";
    if (resSummary) blocks.push(pXml(resSummary, { size: 20, spaceAfter: 60 }));
  }

  if (attachedLetter) {
    blocks.push(pXml("APPENDIX B — ATTACHED COVER LETTER", { bold: true, size: 22, color: "1E3A8A", spaceBefore: 160, spaceAfter: 60, borderBottom: true }));
    const letterText = [attachedLetter.opening, attachedLetter.body, attachedLetter.closing].filter(Boolean).join("\n\n");
    if (letterText) {
      for (const para of letterText.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
        blocks.push(pXml(para, { size: 20, spaceAfter: 60 }));
      }
    }
  }

  return wrapDocxPackage(blocks.join("\n    "));
}

export { DOCX_MIME };
