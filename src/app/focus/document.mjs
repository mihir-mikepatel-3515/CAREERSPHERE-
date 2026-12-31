import { createEmptyMasterProfile } from "../../lib/masterProfileSchema.js";

export const steps = [
  "Personal information",
  "Summary",
  "Experience",
  "Education",
  "Skills",
  "Projects",
  "Additional information",
];
export const groups = {
  workExperience: [
    "Experience",
    "company",
    "jobTitle",
    "location",
    "startDate",
    "endDate",
    "isCurrent",
    "responsibilities",
    "achievements",
  ],
  education: [
    "Education",
    "degree",
    "institution",
    "endDate",
    "grade",
    "description",
  ],
  projects: [
    "Project",
    "projectName",
    "description",
    "technologies",
    "responsibilities",
    "projectUrl",
  ],
  certifications: [
    "Certification",
    "certificateName",
    "issuingOrganization",
    "issueDate",
    "credentialUrl",
  ],
  languages: ["Language", "language", "overallProficiency"],
  achievements: [
    "Award",
    "title",
    "issuingOrganization",
    "dateReceived",
    "description",
  ],
  additionalInformation: ["Interests or training", "title", "details"],
  publicationsResearch: [
    "Publication or research",
    "title",
    "publisher",
    "publicationDate",
    "url",
    "description",
  ],
  customResumeSections: ["Teaching or conference", "sectionTitle", "content"],
};

// Snapshot-based documents keep content in the snapshot and styling in customization.
export function resumeDraftCustomization(customization) {
  const legacyContentKeys = new Set([
    "summary", "headline", "targetRole", "skills", "contactName", "contactEmail",
    "contactPhone", "contactLocation", "customSectionTitle", "customSectionBody",
  ]);
  return Object.fromEntries(Object.entries(customization || {}).filter(([key]) => !legacyContentKeys.has(key)));
}

export function documentProfile(
  source = createEmptyMasterProfile(),
  academic = false,
) {
  const draft = createEmptyMasterProfile();
  const pick = (obj, keys) =>
    Object.fromEntries(
      keys.filter((k) => obj?.[k] != null).map((k) => [k, obj[k]]),
    );
  draft.personalInfo = pick(source.personalInfo, [
    "fullName",
    "email",
    "mobile",
    "city",
    "state",
    "address",
    "postalCode",
    "country",
    "location",
    "profilePhoto",
  ]);
  draft.socialLinks = { ...source.socialLinks };
  for (const link of source.portfolioLinks || []) {
    const key = String(link.platform).toLowerCase();
    if (
      ["linkedin", "github", "website"].includes(key) &&
      !draft.socialLinks[key]
    )
      draft.socialLinks[key] = link.url;
  }
  draft.professionalHeadline =
    source.professionalHeadline || source.personalInfo?.headline || "";
  draft.professionalSummary = source.professionalSummary || "";
  for (const [key, fields] of Object.entries(groups)) {
    if (
      !academic &&
      ["publicationsResearch", "customResumeSections"].includes(key)
    )
      continue;
    draft[key] = (source[key] || [])
      .filter((x) => x && x.includeInResume !== false && !x.isDeleted)
      .map((x) => pick(x, ["id", ...fields.slice(1)]));
  }
  draft.technicalSkills = (source.technicalSkills || [])
    .filter(x => x && !x.isDeleted && x.includeInResume !== false)
    .map(x => typeof x === "string" ? { skillName: x } : {
      ...pick(x, ["proficiency", "level"]),
      skillName: x.skillName || x.name || x.skill,
    })
    .filter((x) => x.skillName);
  for (const item of [
    ...(source.internshipsTraining || []),
    ...(source.industryExperience || []),
    ...(source.managementLeadership || []),
  ]) {
    if (item.isDeleted || item.includeInResume === false) continue;
    if (item.trainingType && !/intern/i.test(item.trainingType)) {
      draft.additionalInformation.push({
        title: item.title,
        details: [item.organization, item.description]
          .filter(Boolean)
          .join(" · "),
      });
    } else
      draft.workExperience.push({
        ...pick(item, groups.workExperience.slice(1)),
        jobTitle: item.jobTitle || item.title || item.leadershipTitle,
        company: item.organization,
        responsibilities: item.responsibilities || item.description,
      });
  }
  for (const item of source.measurableAchievements || []) {
    if (item.isDeleted || item.includeInResume === false) continue;
    draft.achievements.push({
      title: item.achievementTitle,
      description: item.impact,
    });
  }
  for (const [key, sectionTitle, fields] of [
    ["softSkills","Professional skills",["skillName"]],
    ["professionalMemberships","Professional memberships",["organization","role","startDate","endDate","description"]],
    ["volunteerExperience","Volunteer experience",["role","organization","startDate","endDate","description"]]
  ]) {
    const content=(source[key]||[]).filter(x=>x&&!x.isDeleted&&x.includeInResume!==false)
      .map(x=>typeof x==="string"?x:fields.map(f=>x[f]).filter(Boolean).join(" · ")).filter(Boolean).join("\n");
    if(content)draft.customResumeSections.push({id:"profile-"+key,sectionTitle,content});
  }
  return draft;
}

// Keep all approved facts and chronological history. Only rank independent sections.
export function tailorDocument(snapshot, job) {
  const words = text => String(text || "").toLowerCase().match(/[\p{L}\p{N}+#]+(?:\.[\p{L}\p{N}]+)*/gu) || [];
  const terms = new Set(words([job.title, job.skills, job.description].join(" ")));
  const score = text => new Set(words(text).filter(word => terms.has(word))).size;
  const rank = (items, describe) => items.map(item => ({ item, score: score(describe(item)) }))
    .sort((a, b) => b.score - a.score).map(entry => entry.item);
  return {
    ...snapshot,
    technicalSkills: rank(snapshot.technicalSkills, item => item.skillName),
    projects: rank(snapshot.projects, item => [item.projectName, item.technologies].join(" ")),
    certifications: rank(snapshot.certifications, item => item.certificateName),
  };
}

// Apply only facts changed by this approval, leaving unrelated document edits intact.
export function applyDocumentChanges(snapshot, before, after, academic) {
  const previous = documentProfile(before, academic);
  const next = documentProfile(after, academic);
  const result = { ...snapshot };
  function patch(current, old, updated) {
    const fields = { ...current };
    for (const [key, value] of Object.entries(updated)) {
      if (JSON.stringify(old?.[key]) !== JSON.stringify(value)) fields[key] = value;
    }
    return fields;
  }
  for (const key of ["professionalHeadline", "professionalSummary"]) {
    if (next[key] !== previous[key]) result[key] = next[key];
  }
  for (const key of ["personalInfo", "socialLinks"]) {
    result[key] = patch(snapshot[key], previous[key], next[key]);
  }
  for (const key of [...Object.keys(groups), "technicalSkills"]) {
    if (JSON.stringify(previous[key]) === JSON.stringify(next[key])) continue;
    const identify = row => key === "technicalSkills" ? row.skillName.toLowerCase() : row.id || JSON.stringify(row);
    const old = new Map(previous[key].map(row => [identify(row), row]));
    const updated = new Map(next[key].map(row => [identify(row), row]));
    const rows = (snapshot[key] || []).filter(row => !old.has(identify(row)) || updated.has(identify(row)))
      .map(row => updated.has(identify(row)) ? patch(row, old.get(identify(row)), updated.get(identify(row))) : row);
    const included = new Set(rows.map(identify));
    for (const [id, row] of updated) if (!old.has(id) && !included.has(id)) rows.push(row);
    if (key === "technicalSkills" && old.size === updated.size && [...old.keys()].every(id => updated.has(id))) {
      const order = [...updated.keys()];
      const sorted = rows.filter(row => updated.has(identify(row))).sort((a,b) => order.indexOf(identify(a)) - order.indexOf(identify(b)));
      result[key] = rows.map(row => updated.has(identify(row)) ? sorted.shift() : row);
    } else result[key] = rows;
  }
  return result;
}

export function forPrint(rawProfile, template = "") {
  const p = rawProfile && typeof rawProfile === "object" ? rawProfile : {};
  const arr = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);
  const info = p.personalInfo && typeof p.personalInfo === "object" ? p.personalInfo : {};
  const projects = arr(p.projects);
  const certifications = arr(p.certifications);
  const achievements = arr(p.achievements);
  const languages = arr(p.languages);
  const workExperience = arr(p.workExperience);
  const customResumeSections = arr(p.customResumeSections);
  const additionalInformation = arr(p.additionalInformation);
  const location =
    [info.city, info.country].filter(Boolean).join(", ") ||
    info.location ||
    "";
  const join = (...values) => values.filter(Boolean).join("\n");
  // Fill gaps in template-specific layouts through the renderer's existing custom blocks.
  const layout = String(template || "").replace("enhancv-", "");
  const extra = [];
  const line = (...parts) => parts.filter(Boolean).join(" · ");
  const block = (sectionTitle, rows) => {
    if (rows.some(Boolean))
      extra.push({ sectionTitle, content: join(...rows) });
  };
  if (
    ![
      "classic-slate",
      "high-performer-photo",
      "modern-cyan-banner",
      "botanical-editorial",
    ].includes(layout)
  )
    block(
      "Projects",
      projects.map((x) =>
        line(
          x.projectName,
          x.description,
          x.responsibilities,
          x.technologies,
          x.projectUrl,
        ),
      ),
    );
  if (
    ["timeline-accent", "google-college-stripe", "double-rule-serif"].includes(
      layout,
    )
  )
    block(
      "Certifications",
      certifications.map((x) =>
        line(
          x.certificateName,
          x.issuingOrganization,
          x.issueDate,
          x.credentialUrl,
        ),
      ),
    );
  if (
    [
      "google-tech-bar",
      "dark-sidebar-left",
      "double-rule-serif",
      "swiss-rules",
      "navy-top-banner",
    ].includes(layout)
  )
    block(
      "Awards",
      achievements.map((x) =>
        line(x.title, x.issuingOrganization, x.dateReceived, x.description),
      ),
    );
  if (
    [
      "google-tech-bar",
      "google-college-stripe",
      "double-rule-serif",
      "swiss-rules",
      "navy-top-banner",
    ].includes(layout)
  )
    block(
      "Languages",
      languages.map((x) => line(x.language, x.overallProficiency)),
    );
  return {
    ...p,
    personalInfo: { ...info, location },
    workExperience: workExperience.map((x) => ({
      ...x,
      description: join(x.responsibilities, x.achievements, x.description),
    })),
    projects: projects.map((x) => ({
      ...x,
      description: join(
        x.description,
        x.responsibilities,
        x.technologies,
        x.projectUrl,
      ),
    })),
    customResumeSections: [
      ...customResumeSections,
      ...extra,
      ...additionalInformation.map((x) => ({
        sectionTitle: x.title,
        content: x.details,
      })),
    ],
  };
}

export function compare(rawProfile, description = "") {
  const p = rawProfile && typeof rawProfile === "object" ? rawProfile : {};
  const arr = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);
  const terms = String(description || "").match(/[\p{L}][\p{L}\d+#.-]{2,}/gu) || [];
  const evidence = [
    p.professionalSummary,
    p.professionalHeadline,
    ...arr(p.technicalSkills).map((t) => (typeof t === "string" ? t : t.skillName)),
    ...arr(p.workExperience).map((t) => t.responsibilities || t.description),
    ...arr(p.projects).map((t) => t.technologies),
  ]
    .join(" ")
    .toLowerCase();
  return [...new Set(terms.map((t) => t.toLowerCase().replace(/[.-]+$/, "")))]
    .filter(
      (t) =>
        !evidence.includes(t) &&
        !/^(and|the|for|with|your|our|job|years|work|will|are|you|that|this|from|have|experience|skills)$/.test(
          t,
        ),
    )
    .slice(0, 10);
}
