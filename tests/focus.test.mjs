import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyMasterProfile } from "../src/lib/masterProfileSchema.js";
import {
  documentProfile,
  tailorDocument,
  applyDocumentChanges,
  forPrint,
  compare,
  steps,
} from "../src/app/focus/document.mjs";
import { extractFacts } from "../src/lib/server/ai/profileFacts.mjs";
import { offline, stripSecrets } from "../src/lib/server/ai/offline.mjs";

test("seven editable groups and no required work history", () => {
  assert.equal(steps.length, 7);
  assert.deepEqual(
    forPrint(documentProfile(), "enhancv-classic-slate").workExperience,
    [],
  );
});

test("projection preserves original, excludes retired fields and separates research", () => {
  const p = createEmptyMasterProfile();
  Object.assign(p.personalInfo, {
    fullName: "Casey",
    gender: "hidden",
    city: "Surat",
    country: "India",
  });
  p.softSkills.push({ skillName: "Communication" });
  p.technicalSkills.push({ skillName: "SQL" });
  p.careerPreferences.expectedSalary = "hidden";
  p.workExperience.push({
    company: "Example",
    salary: "hidden",
    responsibilities: "Support",
    achievements: "Improved reporting",
  });
  p.publicationsResearch.push({ title: "Optics" });
  p.managementLeadership.push({
    leadershipTitle: "Mentor",
    organization: "Library",
  });
  p.internshipsTraining.push(
    { title: "Workshop", trainingType: "Course" },
    { title: "Placement", trainingType: "Internship" },
  );
  const original = structuredClone(p);
  const resume = documentProfile(p);
  assert.deepEqual(p, original);
  assert.equal(JSON.stringify(resume).includes("hidden"), false);
  assert.equal(resume.customResumeSections.some((s) => s.sectionTitle === "Professional skills" && s.content.includes("Communication")), true);
  assert.equal(resume.workExperience.length, 3);
  assert.equal(resume.additionalInformation.length, 1);
  assert.equal(resume.publicationsResearch.length, 0);
  assert.equal(
    documentProfile(p, true).publicationsResearch[0].title,
    "Optics",
  );
  assert.deepEqual(compare(resume, "SQL Python"), ["python"]);
  const output = forPrint(resume, "enhancv-classic-slate");
  assert.equal(output.personalInfo.location, "Surat, India");
  assert.match(output.workExperience[0].description, /Improved reporting/);
});

test("optional project and training content survives a compact layout", () => {
  const p = documentProfile();
  p.projects.push({ projectName: "Map", technologies: "PostGIS" });
  p.additionalInformation.push({ title: "Training", details: "Testing" });
  assert.deepEqual(
    forPrint(p, "enhancv-swiss-rules").customResumeSections.map(
      (x) => x.sectionTitle,
    ),
    ["Projects", "Training"],
  );
});

test("local import ignores unsupported paths and ungrounded model text", () => {
  const paths = extractFacts(
    "My name is Lee Parker. Skills: SQL, Java. Admin: yes.",
    { professionalSummary: "Invented experience" },
  ).proposals.map((x) => x.path);
  assert.deepEqual(paths.sort(), [
    "personalInfo.fullName",
    "technicalSkills",
    "technicalSkills",
  ]);
  assert.deepEqual(
    extractFacts(
      '{"id":"other","role":"admin","personalInfo":{"password":"private"}}',
    ).proposals,
    [],
  );
  assert.equal(stripSecrets("password=private").includes("private"), false);
  assert.equal(
    offline({
      feature: "resume-assist",
      messages: [{ content: '{"headline":"Engineer"}' }],
    }),
    "Engineer",
  );
});

test("job tailoring ranks approved facts without changing the general document", () => {
  const draft = documentProfile({
    technicalSkills: ["Java", { skillName: "JavaScript", proficiency: "Advanced" },
      { skillName: "Rust", isDeleted: true }, { skillName: "SQL", includeInResume: false }],
    projects: [{ projectName: "Inventory" }, { projectName: "Maps", technologies: "React" }],
    certifications: [{ certificateName: "AWS" }, { certificateName: "Azure" }],
  });
  const tailored = tailorDocument(draft, { title: "JavaScript engineer", skills: ["React"], description: "Azure and Go." });
  assert.deepEqual(tailored.technicalSkills, [{ skillName: "JavaScript", proficiency: "Advanced" }, { skillName: "Java" }]);
  assert.equal(tailored.projects[0].projectName, "Maps");
  assert.equal(tailored.certifications[0].certificateName, "Azure");
  assert.equal(draft.technicalSkills[0].skillName, "Java");
  assert.equal(draft.projects[0].projectName, "Inventory");
});

test("builder approvals retain custom document edits and omitted sections", () => {
  const before = { personalInfo: { fullName: "Original" }, technicalSkills: ["SQL"],
    workExperience: [{ id: "1", jobTitle: "Engineer", company: "Test" }] };
  const draft = documentProfile(before);
  draft.personalInfo.fullName = "Edited";
  draft.workExperience[0].company = "Edited company";
  draft.technicalSkills = [];
  const after = { ...before, technicalSkills: ["SQL", "Python"],
    workExperience: [{ ...before.workExperience[0], jobTitle: "Senior Engineer" }] };
  const updated = applyDocumentChanges(draft, before, after, false);
  assert.equal(updated.personalInfo.fullName, "Edited");
  assert.equal(updated.workExperience[0].company, "Edited company");
  assert.equal(updated.workExperience[0].jobTitle, "Senior Engineer");
  assert.deepEqual(updated.technicalSkills, [{ skillName: "Python" }]);
  assert.equal(draft.workExperience[0].jobTitle, "Engineer");
});
