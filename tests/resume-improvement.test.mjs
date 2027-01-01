import assert from "node:assert/strict";
import test from "node:test";
import { applyResumeImprovements, resumeImprovementFields } from "../src/lib/resumeImprovement.mjs";
import { improvementChoices, selectResumeImprovements } from "../src/lib/server/ai/resumeImprovement.mjs";

test("resume improvement preserves identities, credentials, quantities, and record associations", () => {
  const original = {
    personalInfo: { fullName: "Casey Example", email: "casey@example.com", profilePhoto: "photo.jpg" },
    professionalHeadline: "quality engineer",
    professionalSummary: "Worked on research in order to understand release quality.",
    workExperience: [{
      id: "work1", company: "Lotus Labs", jobTitle: "Quality Engineer", startDate: "2021",
      responsibilities: "Helped test 12 releases in March 2024.", achievements: "Worked on a 20% reduction in setup time.",
    }],
    technicalSkills: [{ skillName: "javascript", proficiency: "Intermediate" }, "sql"],
    projects: [{ projectName: "Fixture Project", description: "Worked on browser compatibility.", technologies: "python, sql" }],
    education: [{ degree: "BSc", institution: "Example University", description: "Helped with lab exercises." }],
    achievements: [{ title: "Faculty Award", description: "Worked on a university presentation." }],
    additionalInformation: [{ title: "Volunteer training", details: "Worked on onboarding." }],
    customResumeSections: [{ sectionTitle: "Teaching", content: "Helped prepare tutorial notes." }],
  };
  const fields = resumeImprovementFields(original);
  const candidates = fields.map(({ key, value, kind }) => ({
    key, before: value, options: improvementChoices(value, kind),
  })).filter(item => item.options.length);
  const patch = selectResumeImprovements(candidates);
  const improved = applyResumeImprovements(original, patch);

  assert.equal(improved.professionalHeadline, "Quality engineer");
  assert.equal(improved.professionalSummary, "Contributed to research to understand release quality.");
  assert.deepEqual(improved.personalInfo, original.personalInfo);
  assert.deepEqual(improved.workExperience[0], {
    ...original.workExperience[0],
    responsibilities: "Assisted in testing 12 releases in March 2024.",
    achievements: "Contributed to a 20% reduction in setup time.",
  });
  assert.deepEqual(improved.technicalSkills, [{ skillName: "JavaScript", proficiency: "Intermediate" }, "SQL"]);
  assert.deepEqual(improved.projects[0], { projectName: "Fixture Project", description: "Contributed to browser compatibility.", technologies: "Python, SQL" });
  assert.deepEqual(improved.education[0], { degree: "BSc", institution: "Example University", description: "Supported lab exercises." });
  assert.deepEqual(improved.achievements[0], { title: "Faculty Award", description: "Contributed to a university presentation." });
  assert.equal(improved.additionalInformation[0].details, "Contributed to onboarding.");
  assert.deepEqual(improved.customResumeSections[0], { sectionTitle: "Teaching", content: "Assisted in preparing tutorial notes." });
  assert.deepEqual(applyResumeImprovements(improved, patch, true), original);

  const unrelatedEdit = { ...improved, personalInfo: { ...improved.personalInfo, city: "Surat" } };
  assert.deepEqual(applyResumeImprovements(unrelatedEdit, patch, true).personalInfo, unrelatedEdit.personalInfo);
  assert.equal(applyResumeImprovements({ ...improved, professionalSummary: "Manually revised." }, patch, true), null);
  assert.equal(applyResumeImprovements({ ...original, professionalSummary: "New unsaved text." }, patch), null);
});

test("the provider can select only offered wording and cannot add content to empty fields", () => {
  const before = "Helped with accessibility reviews at Lotus Labs.";
  const candidates = [{ key: "work", before, options: improvementChoices(before, "prose") }];
  assert.equal(selectResumeImprovements(candidates, [{ index: 0, option: 1 }])[0].after, "Assisted with accessibility reviews at Lotus Labs.");
  assert.equal(selectResumeImprovements(candidates, [{ index: 0, option: 99 }])[0].after, "Supported accessibility reviews at Lotus Labs.");
  assert.deepEqual(resumeImprovementFields({ professionalSummary: "", education: [{ degree: "BSc", description: "" }] }), []);
  assert.deepEqual(improvementChoices("Did not lead the team.", "prose"), []);
});
