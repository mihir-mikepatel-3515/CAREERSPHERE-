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

  for (const item of rawProposals) {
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
        if (!label) continue;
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

    if (path === "workExperience" && item.proposedValue && typeof item.proposedValue === "object") {
      const inc = item.proposedValue;
      const incCompany = String(inc.company || "").trim().toLowerCase();
      const incTitle = canonicalTitle(inc.jobTitle || inc.title || "");
      const matchedExp = existingExps.find(
        (e) =>
          (incCompany && String(e.company || "").trim().toLowerCase() === incCompany) ||
          (incTitle && canonicalTitle(e.jobTitle || e.title || "") === incTitle)
      );
      if (matchedExp) {
        const sameTitle = !incTitle || canonicalTitle(matchedExp.jobTitle || "") === incTitle;
        const sameCompany = !incCompany || String(matchedExp.company || "").trim().toLowerCase() === incCompany;
        const sameDesc = !inc.description || String(matchedExp.description || "").trim().toLowerCase() === String(inc.description || "").trim().toLowerCase();
        if (sameTitle && sameCompany && sameDesc) continue;
        out.push({
          ...item,
          action: "UPDATE",
          recordId: matchedExp.id || null,
          oldValue: `${matchedExp.jobTitle || ""}${matchedExp.company ? ` at ${matchedExp.company}` : ""}`.trim(),
        });
        continue;
      }
      out.push({ ...item, action: "ADD", oldValue: null });
      continue;
    }

    if (path === "education" && item.proposedValue && typeof item.proposedValue === "object") {
      const inc = item.proposedValue;
      const incDeg = canonicalDegree(inc.degree || "");
      const incInst = String(inc.institution || "").trim().toLowerCase();
      const matchedEdu = existingEdus.find(
        (e) =>
          (incDeg && canonicalDegree(e.degree || "") === incDeg) &&
          (!incInst || String(e.institution || "").trim().toLowerCase() === incInst)
      );
      if (matchedEdu) continue;
      out.push({ ...item, action: "ADD", oldValue: null });
      continue;
    }

    out.push(item);
  }

  return out;
}
