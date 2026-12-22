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
    .map((x) => ({ skillName: typeof x === "string" ? x : x.skillName }))
    .filter((x) => x.skillName);
  for (const item of [
    ...(source.internshipsTraining || []),
    ...(source.industryExperience || []),
    ...(source.managementLeadership || []),
  ]) {
    if (item.isDeleted) continue;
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
  for (const item of source.measurableAchievements || [])
    draft.achievements.push({
      title: item.achievementTitle,
      description: item.impact,
    });
  return draft;
}

export function forPrint(p, template) {
  const location =
    [p.personalInfo.city, p.personalInfo.country].filter(Boolean).join(", ") ||
    p.personalInfo.location;
  const join = (...values) => values.filter(Boolean).join("\n");
  // Fill gaps in template-specific layouts through the renderer's existing custom blocks.
  const layout = template.replace("enhancv-", "");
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
      p.projects.map((x) =>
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
      p.certifications.map((x) =>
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
      p.achievements.map((x) =>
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
      p.languages.map((x) => line(x.language, x.overallProficiency)),
    );
  return {
    ...p,
    personalInfo: { ...p.personalInfo, location },
    workExperience: p.workExperience.map((x) => ({
      ...x,
      description: join(x.responsibilities, x.achievements),
    })),
    projects: p.projects.map((x) => ({
      ...x,
      description: join(
        x.description,
        x.responsibilities,
        x.technologies,
        x.projectUrl,
      ),
    })),
    customResumeSections: [
      ...p.customResumeSections,
      ...extra,
      ...p.additionalInformation.map((x) => ({
        sectionTitle: x.title,
        content: x.details,
      })),
    ],
  };
}

export function compare(p, description) {
  const terms = description.match(/[\p{L}][\p{L}\d+#.-]{2,}/gu) || [];
  const evidence = [
    p.professionalSummary,
    p.professionalHeadline,
    ...p.technicalSkills.map((t) => t.skillName),
    ...p.workExperience.map((t) => t.responsibilities),
    ...p.projects.map((t) => t.technologies),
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
