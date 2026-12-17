const STOP_WORDS = new Set(["and", "the", "for", "with", "from", "that", "you", "are", "job", "role", "work", "experience", "years"]);

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[^\p{L}\p{N}+#. ]/gu, " ").replace(/\s+/g, " ").trim();
}

function tokens(value) {
  return normalize(value).split(" ").filter((word) => word.length > 1 && !STOP_WORDS.has(word));
}

function getSkillNames(section) {
  if (!Array.isArray(section)) return [];
  return section.map((item) => typeof item === "string" ? item : item?.skillName || item?.name || item?.skill || item?.title || "").map(normalize).filter(Boolean);
}

export function computeJobMatchScore(job, profile) {
  if (!job || !profile || typeof profile !== "object") return null;
  const skills = [...new Set([
    ...getSkillNames(profile.technicalSkills),
    ...getSkillNames(profile.softSkills),
    ...getSkillNames(profile.skills),
  ])];
  const candidateTitles = [
    profile.professionalHeadline,
    profile.careerPreferences?.targetRole,
    ...(Array.isArray(profile.workExperience) ? profile.workExperience.map((item) => item?.jobTitle || item?.title) : []),
    ...(Array.isArray(profile.industryExperience) ? profile.industryExperience.map((item) => item?.jobTitle) : []),
  ].filter(Boolean).map(normalize);
  const candidateContext = [
    profile.professionalSummary,
    ...candidateTitles,
    ...skills,
    ...(Array.isArray(profile.workExperience) ? profile.workExperience.flatMap((item) => [item?.description, item?.responsibilities, item?.achievements]) : []),
    ...(Array.isArray(profile.projects) ? profile.projects.flatMap((item) => [item?.projectName, item?.description, item?.technologies]) : []),
  ].flat(Infinity).filter(Boolean).join(" ");
  const profileWords = new Set(tokens(candidateContext));
  if (!skills.length && !candidateTitles.length && !profileWords.size) return null;

  const skillValues = Array.isArray(job.skills) ? job.skills : typeof job.skills === "string" ? job.skills.split(",") : [];
  const jobSkills = [...new Set(skillValues.map(normalize).filter(Boolean))];
  const jobTitleWords = [...new Set(tokens(`${job.title || ""} ${job.category || ""}`))];
  const jobContextWords = [...new Set(tokens(`${job.title || ""} ${job.category || ""} ${skillValues.join(" ")}`))];

  const dimensions = [];
  if (jobSkills.length && skills.length) {
    const matched = jobSkills.filter((jobSkill) => skills.some((profileSkill) => profileSkill === jobSkill || profileSkill.includes(jobSkill) || jobSkill.includes(profileSkill)));
    dimensions.push({ weight: 70, score: (matched.length / jobSkills.length) * 100 });
  }
  if (jobTitleWords.length && candidateTitles.length) {
    const titleWords = new Set(candidateTitles.flatMap(tokens));
    const overlap = jobTitleWords.filter((word) => titleWords.has(word)).length;
    dimensions.push({ weight: 20, score: (overlap / jobTitleWords.length) * 100 });
  }
  if (jobContextWords.length && profileWords.size) {
    const overlap = jobContextWords.filter((word) => profileWords.has(word)).length;
    dimensions.push({ weight: 10, score: (overlap / jobContextWords.length) * 100 });
  }
  if (!dimensions.length) return null;
  const totalWeight = dimensions.reduce((sum, dimension) => sum + dimension.weight, 0);
  return Math.round(dimensions.reduce((sum, dimension) => sum + dimension.score * dimension.weight, 0) / totalWeight);
}
