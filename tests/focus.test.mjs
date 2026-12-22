import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyMasterProfile } from "../src/lib/masterProfileSchema.js";
import {
  documentProfile,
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
  p.softSkills.push({ skillName: "hidden" });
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
