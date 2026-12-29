// Semantic normalization, synonym matching, profile diffing, and removal intent detection.

const SKILL_SYNONYMS = new Map([
  ["reactjs", "react"],
  ["react.js", "react"],
  ["react js", "react"],
  ["js", "javascript"],
  ["ecmascript", "javascript"],
  ["ts", "typescript"],
  ["nodejs", "node.js"],
  ["node js", "node.js"],
  ["node", "node.js"],
  ["nextjs", "next.js"],
  ["next js", "next.js"],
  ["next", "next.js"],
  ["postgres", "postgresql"],
  ["tailwindcss", "tailwind css"],
  ["tailwind", "tailwind css"],
  ["html5", "html"],
  ["css3", "css"],
  ["cpp", "c++"],
  ["csharp", "c#"],
  ["py", "python"],
  ["mongo", "mongodb"],
]);

const TITLE_SYNONYMS = new Map([
  ["full-stack developer", "full stack developer"],
  ["fullstack developer", "full stack developer"],
  ["front-end developer", "frontend developer"],
  ["front end developer", "frontend developer"],
  ["back-end developer", "backend developer"],
  ["back end developer", "backend developer"],
  ["swe", "software engineer"],
  ["ux/ui designer", "ui/ux designer"],
]);

const DEGREE_SYNONYMS = new Map([
  ["bca", "bachelor of computer applications"],
  ["mca", "master of computer applications"],
  ["btech", "bachelor of technology"],
  ["b.tech", "bachelor of technology"],
  ["mtech", "master of technology"],
  ["m.tech", "master of technology"],
  ["bsc", "bachelor of science"],
  ["b.sc", "bachelor of science"],
  ["msc", "master of science"],
  ["m.sc", "master of science"],
  ["mba", "master of business administration"],
]);

export function canonicalizeToken(value, map) {
  const clean = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!clean) return "";
  return map.get(clean) || clean;
}

export function canonicalSkill(value) {
  const raw = typeof value === "string" ? value : value?.skillName || value?.name || value?.skill || "";
  return canonicalizeToken(raw, SKILL_SYNONYMS);
}

export function canonicalTitle(value) {
  return canonicalizeToken(value, TITLE_SYNONYMS);
}

export function canonicalDegree(value) {
  return canonicalizeToken(value, DEGREE_SYNONYMS);
}

function getProfileSkillsList(profile) {
  const tech = Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [];
  const soft = Array.isArray(profile?.softSkills) ? profile.softSkills : [];
  return [...tech, ...soft]
    .map((item) => (typeof item === "string" ? item : item?.skillName || item?.name || item?.skill || ""))
    .map((s) => String(s || "").trim())
    .filter(Boolean);
}

function skillName(skill) {
  return typeof skill === "string" ? skill : skill?.skillName || skill?.name || skill?.skill;
}

// Reuse the original records so a change in order cannot overwrite skill details.
export function orderedSkills(records, names) {
  if (!Array.isArray(records) || !Array.isArray(names) || !names.length || names.length !== records.length) return null;
  const byName = new Map(records.map(record => [canonicalSkill(record), record]));
  if (byName.size !== records.length || byName.has("")) return null;
  const result = [];
  for (const name of names) {
    const key = canonicalSkill(name);
    if (!byName.has(key)) return null;
    result.push(byName.get(key));
    byName.delete(key);
  }
  return result;
}

export function skillOrderRequest(text, profile) {
  const match = text.trim().match(/^(?:move|put) (.+?) (?:first|to the top)(?: in (?:my )?skills)?[.!]?$/i)
    || text.trim().match(/^reorder (?:my )?(?:technical )?skills:\s*(.+)$/i);
  if (!match) return null;
  const records = profile.technicalSkills || [];
  const oldValue = records.map(skillName);
  const priority = match[1].split(",").map(name => canonicalSkill(name.trim()));
  const names = [...priority, ...oldValue.filter(name => !priority.includes(canonicalSkill(name)))];
  const ordered = orderedSkills(records, names);
  if (!ordered) throw new Error("Please list each existing technical skill only once.");
  return { path: "technicalSkills", action: "REORDER", oldValue, proposedValue: ordered.map(skillName) };
}

export function detectRemovalProposals(text, profile = {}) {
  const clean = String(text || "").trim();
  if (!clean) return [];
  const match = clean.match(/\b(?:remove|delete|drop)\s+([a-z0-9+#.\-/ ]{1,40}?)(?:\s+from\s+(?:my\s+)?(?:skills|profile|technical skills|soft skills))?[.!?]?$/i);
  if (!match) return [];
  const target = canonicalSkill(match[1]);
  if (!target) return [];

  const tech = Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [];
  const soft = Array.isArray(profile?.softSkills) ? profile.softSkills : [];

  const foundTech = tech.find((item) => canonicalSkill(item) === target);
  if (foundTech) {
    const label = typeof foundTech === "string" ? foundTech : foundTech.skillName || foundTech.name;
    return [{
      field: "technicalSkills",
      fieldLabel: "Technical Skill",
      action: "DELETE",
      path: "technicalSkills",
      recordId: typeof foundTech === "object" ? foundTech.id || null : null,
      oldValue: label,
      proposedValue: label,
      explanation: `Requested removal of "${label}" from technical skills.`,
    }];
  }

  const foundSoft = soft.find((item) => canonicalSkill(item) === target);
  if (foundSoft) {
    const label = typeof foundSoft === "string" ? foundSoft : foundSoft.skillName || foundSoft.name;
    return [{
      field: "softSkills",
      fieldLabel: "Soft Skill",
      action: "DELETE",
      path: "softSkills",
      recordId: typeof foundSoft === "object" ? foundSoft.id || null : null,
      oldValue: label,
      proposedValue: label,
      explanation: `Requested removal of "${label}" from soft skills.`,
    }];
  }

  return [];
}

/**
 * Compares extracted proposals against the existing approved Master Profile
 * using semantic normalization so unchanged/equivalent facts are filtered out.
 */
export function filterAndClassifyProposals(rawProposals = [], profile = {}) {
  const existingSkills = new Set(getProfileSkillsList(profile).map(canonicalSkill));
  const existingHeadline = canonicalTitle(profile?.professionalHeadline || profile?.personalInfo?.headline || "");
  const existingName = String(profile?.personalInfo?.fullName || "").trim().toLowerCase();
  const existingLocation = String(profile?.personalInfo?.location || "").trim().toLowerCase();
  const existingSummary = String(profile?.professionalSummary || "").trim().toLowerCase();
  const existingExps = Array.isArray(profile?.workExperience) ? profile.workExperience : [];
  const existingEdus = Array.isArray(profile?.education) ? profile.education : [];

  const out = [];

  for (const raw of rawProposals.flatMap(item => {
    const section = item?.path || item?.section || item?.field;
    if (Array.isArray(profile[section]) && Array.isArray(item?.proposedValue) && item.action !== "REORDER") {
      return item.proposedValue.map(proposedValue => ({ ...item, proposedValue }));
    }
    return [item];
  })) {
    if (!raw || ["UNCHANGED", "NO_CHANGE", "NO CHANGE"].includes(raw.action)) continue;
    const item = { ...raw, path: raw.path || raw.section || raw.field };
    if (["CLARIFY", "NEEDS_CLARIFICATION"].includes(item.action)) {
      out.push({ ...item, action: "NEEDS_CLARIFICATION" });
      continue;
    }
    if (["MERGE", "REPLACE"].includes(item.action)) {
      item.operation = item.action;
      item.action = "UPDATE";
    }
    if (item.action === "REORDER") {
      const records = profile[item.path];
      const ordered = ["technicalSkills", "softSkills"].includes(item.path) && orderedSkills(records, item.proposedValue);
      if (ordered && ordered.some((record, i) => record !== records[i])) {
        out.push({ ...item, oldValue: records.map(skillName), proposedValue: ordered.map(skillName) });
      }
      continue;
    }
    if (!item || typeof item !== "object") continue;
    if (item.action === "DELETE") {
      out.push(item);
      continue;
    }

    const path = String(item.path || item.field || "").trim();

    if (path === "technicalSkills" || path === "softSkills") {
      const incomingRaw = Array.isArray(item.proposedValue)
        ? item.proposedValue
        : typeof item.proposedValue === "string"
          ? item.proposedValue.split(/,|\band\b/i).map((s) => s.trim()).filter(Boolean)
          : [item.proposedValue];
      const novel = incomingRaw.filter((s) => {
        const c = canonicalSkill(s);
        return c && !existingSkills.has(c);
      });
      if (!novel.length) continue;
      for (const s of novel) {
        const label = typeof s === "string" ? s.trim() : s?.skillName || s?.name || "";
        if (!label || existingSkills.has(canonicalSkill(label))) continue;
        existingSkills.add(canonicalSkill(label));
        out.push({
          ...item,
          action: "ADD",
          oldValue: null,
          proposedValue: typeof s === "object" && s !== null ? { ...s, skillName: label } : { skillName: label },
        });
      }
      continue;
    }

    if (path === "personalInfo.fullName") {
      const inc = String(item.proposedValue || "").trim();
      if (!inc || inc.toLowerCase() === existingName) continue;
      out.push({
        ...item,
        action: existingName ? "UPDATE" : "ADD",
        oldValue: profile?.personalInfo?.fullName || null,
      });
      continue;
    }

    if (path === "personalInfo.location") {
      const inc = String(item.proposedValue || "").trim();
      if (!inc || inc.toLowerCase() === existingLocation) continue;
      out.push({
        ...item,
        action: existingLocation ? "UPDATE" : "ADD",
        oldValue: profile?.personalInfo?.location || null,
      });
      continue;
    }

    if (path === "professionalHeadline" || path === "personalInfo.headline") {
      const inc = String(item.proposedValue || "").trim();
      if (!inc || canonicalTitle(inc) === existingHeadline) continue;
      out.push({
        ...item,
        path: "professionalHeadline",
        action: existingHeadline ? "UPDATE" : "ADD",
        oldValue: profile?.professionalHeadline || profile?.personalInfo?.headline || null,
      });
      continue;
    }

    if (path === "professionalSummary") {
      const inc = String(item.proposedValue || "").trim();
      if (!inc || inc.toLowerCase() === existingSummary) continue;
      if (/^my skills\b/i.test(inc) && inc.length < 120) continue;
      out.push({
        ...item,
        action: existingSummary ? "UPDATE" : "ADD",
        oldValue: profile?.professionalSummary || null,
      });
      continue;
    }

    if (path.startsWith("personalInfo.") && path !== "personalInfo.headline") {
      const subKey = path.slice("personalInfo.".length);
      const inc = String(item.proposedValue || "").trim();
      const existingVal = String(profile?.personalInfo?.[subKey] || "").trim();
      if (!inc) continue;
      if (existingVal && inc.toLowerCase() === existingVal.toLowerCase()) continue;
      out.push({
        ...item,
        action: existingVal ? "UPDATE" : "ADD",
        oldValue: existingVal || null,
      });
      continue;
    }

    const inc = item.proposedValue;
    if ((path === "projects" || path === "certifications" || path === "languages" || path === "achievements" || path === "internshipsTraining" || path === "publicationsResearch") && inc && typeof inc === "object") {
      const idKeys = {
        projects: ["projectName"],
        certifications: ["certificateName", "issuingOrganization"],
        languages: ["language"],
        achievements: ["title", "issuingOrganization"],
        internshipsTraining: ["title", "organization"],
        publicationsResearch: ["title"],
      }[path];
      const existingArr = Array.isArray(profile?.[path]) ? profile[path] : [];
      const norm = (v) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
      const match = existingArr.find((rec) =>
        idKeys.every((k) => inc[k] && norm(rec?.[k]) === norm(inc[k]))
      );
      if (match) {
        const changes = Object.entries(inc).filter(([k, v]) => {
          if (v == null || v === "" || ["id", "createdAt", "updatedAt"].includes(k)) return false;
          return norm(v) !== norm(match[k]);
        });
        if (!changes.length) continue;
        out.push({
          ...item,
          action: "UPDATE",
          recordId: match.id,
          oldValue: match,
          proposedValue: {
            ...Object.fromEntries(idKeys.map((k) => [k, match[k]])),
            ...Object.fromEntries(changes),
          },
        });
        continue;
      }
      out.push({ ...item, action: item.action === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "ADD", oldValue: null });
      continue;
    }

    if ((path === "workExperience" || path === "education") && inc && typeof inc === "object") {
      const work = path === "workExperience";
      const organization = work ? "company" : "institution";
      const title = work ? "jobTitle" : "degree";
      const normalize = work ? canonicalTitle : canonicalDegree;
      const clean = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
      const candidates = (work ? existingExps : existingEdus).filter(record => {
        if (item.recordId) return record.id === item.recordId;
        if (!inc[organization] || clean(record[organization]) !== clean(inc[organization])) return false;
        if (inc.startDate && record.startDate && inc.startDate !== record.startDate) return false;
        return work || !inc.degree || normalize(inc.degree) === normalize(record.degree);
      });
      const match = candidates.find(r => normalize(r[title]) === normalize(inc[title])) ||
        (candidates.length === 1 && (!inc[title] || item.action === "UPDATE" || inc.startDate && inc.startDate === candidates[0].startDate) ? candidates[0] : null);
      if (match) {
        const changes = Object.entries(inc).filter(([key, value]) => {
          if (value == null || value === "" || ["id","createdAt","updatedAt"].includes(key)) return false;
          if (key === title) return normalize(value) !== normalize(match[key]);
          return clean(value) !== clean(match[key]);
        });
        if (!changes.length) continue;
        out.push({ ...item, action: "UPDATE", recordId: match.id, oldValue: match,
          proposedValue: { [organization]: match[organization], [title]: match[title], ...Object.fromEntries(changes) } });
      } else out.push({ ...item, action: "ADD", oldValue: null });
      continue;
    }

    out.push(item);
  }

  return out;
}
