const sections = {
  workExperience: ["Work experience", ["responsibilities", "description", "achievements"]],
  achievements: ["Achievements", ["title", "description"]],
  technicalSkills: ["Technical skills", ["skillName"]],
  projects: ["Projects", ["description", "responsibilities", "technologies"]],
  education: ["Education", ["description"]],
  additionalInformation: ["Additional information", ["title", "details"]],
  publicationsResearch: ["Publications and research", ["description"]],
  customResumeSections: ["Additional sections", ["content"]],
};

function field(key, value, label, kind, row, property) {
  return { key, value, label, kind, row, property };
}

export function resumeImprovementFields(snapshot) {
  const fields = [
    field("professionalHeadline", snapshot.professionalHeadline, "Professional headline", "label"),
    field("professionalSummary", snapshot.professionalSummary, "Professional summary", "prose"),
  ];

  for (const [section, [label, properties]] of Object.entries(sections)) {
    for (const [index, record] of (snapshot[section] || []).entries()) {
      if (!record || record.isDeleted) continue;
      for (const property of properties) {
        const skill = section === "technicalSkills" || property === "technologies";
        const kind = skill ? "skill" : property === "title" ? "label" : "prose";
        const value = typeof record === "string" && skill ? record : record[property];
        const detail = properties.length > 1 ? " · " + property.replace(/^[a-z]/, letter => letter.toUpperCase()) : "";
        fields.push(field(`${section}:${index}:${property}:${record.id || ""}`, value, `${label} ${index + 1}${detail}`, kind, index, property));
      }
    }
  }
  return fields.filter(item => typeof item.value === "string" && item.value.trim());
}

// Compare every affected field before changing any of them. This also protects
// edits made after approval when undo is requested.
export function applyResumeImprovements(snapshot, changes, undo = false) {
  const fields = new Map(resumeImprovementFields(snapshot).map(item => [item.key, item]));
  const expected = undo ? "after" : "before";
  const replacement = undo ? "before" : "after";
  if (changes.some(change => fields.get(change.key)?.value !== change[expected])) return null;

  const next = { ...snapshot };
  for (const change of changes) {
    const item = fields.get(change.key);
    if (item.row === undefined) {
      next[item.key] = change[replacement];
      continue;
    }
    const section = item.key.split(":")[0];
    if (next[section] === snapshot[section]) next[section] = [...snapshot[section]];
    const current = next[section][item.row];
    next[section][item.row] = typeof current === "string" ? change[replacement] : { ...current, [item.property]: change[replacement] };
  }
  return next;
}
