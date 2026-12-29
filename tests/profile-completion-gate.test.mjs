import test from "node:test";
import assert from "node:assert/strict";
import { computeProfileCompletion, profileProgress } from "../src/lib/profileProgress.mjs";

test("computeProfileCompletion matches canonical profileProgress and enforces shared 50% gate", () => {
  const empty = computeProfileCompletion({});
  assert.equal(empty.percentage, 0);
  assert.equal(empty.resumeUnlocked, false);
  assert.equal(empty.portfolioUnlocked, false);
  assert.ok(empty.incompleteSections.length >= 5);

  const partial = computeProfileCompletion({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210" },
    professionalHeadline: "Full Stack Developer",
  });
  assert.deepEqual(partial, profileProgress({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210" },
    professionalHeadline: "Full Stack Developer",
  }));
  assert.ok(partial.percentage > 0 && partial.percentage < 50);
  assert.equal(partial.resumeUnlocked, false);
  assert.equal(partial.portfolioUnlocked, false);

  const unlocked = computeProfileCompletion({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210", city: "Ahmedabad" },
    professionalHeadline: "Full Stack Developer",
    professionalSummary: "Experienced React and Node.js engineer building scalable SaaS web apps.",
    workExperience: [{ jobTitle: "Software Engineer", company: "TechNova", startDate: "2023-01", isCurrent: true }],
    education: [{ degree: "B.Tech", institution: "GTU", graduationYear: "2022" }],
    technicalSkills: [{ skillName: "React" }, { skillName: "Node.js" }],
  });
  assert.ok(unlocked.percentage >= 50);
  assert.equal(unlocked.resumeUnlocked, true);
  assert.equal(unlocked.portfolioUnlocked, true);
});
