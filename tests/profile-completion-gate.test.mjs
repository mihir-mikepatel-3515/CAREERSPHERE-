import test from "node:test";
import assert from "node:assert/strict";
import {
  computeProfileCompletion,
  getUnlockThresholds,
  PROFILE_UNLOCK_THRESHOLD,
  profileProgress,
} from "../src/lib/profileProgress.mjs";

test("computeProfileCompletion matches canonical profileProgress and enforces shared 20% gate", () => {
  assert.equal(PROFILE_UNLOCK_THRESHOLD, 20);
  assert.deepEqual(getUnlockThresholds(), {
    resume: 20,
    coverLetter: 20,
    portfolio: 20,
    jobs: 20,
    applications: 20,
  });

  const empty = computeProfileCompletion({});
  assert.equal(empty.percentage, 0);
  assert.equal(empty.resumeUnlocked, false);
  assert.equal(empty.portfolioUnlocked, false);
  assert.ok(empty.incompleteSections.length >= 5);

  const below = computeProfileCompletion({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210" },
    professionalHeadline: "Full Stack Developer",
  });
  assert.deepEqual(below, profileProgress({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210" },
    professionalHeadline: "Full Stack Developer",
  }));
  assert.ok(below.percentage > 0 && below.percentage < 20);
  assert.equal(below.resumeUnlocked, false);
  assert.equal(below.portfolioUnlocked, false);

  const at20 = computeProfileCompletion({
    professionalHeadline: "Full Stack Developer",
    professionalSummary: "Experienced React and Node.js engineer building scalable SaaS web apps.",
  });
  assert.equal(at20.percentage, 20);
  assert.equal(at20.resumeUnlocked, true);
  assert.equal(at20.portfolioUnlocked, true);

  const above = computeProfileCompletion({
    personalInfo: { fullName: "Aarav Mehta", email: "aarav@example.com", mobile: "+91 9876543210", city: "Ahmedabad" },
    professionalHeadline: "Full Stack Developer",
    professionalSummary: "Experienced React and Node.js engineer building scalable SaaS web apps.",
  });
  assert.ok(above.percentage > 20);
  assert.equal(above.resumeUnlocked, true);
  assert.equal(above.portfolioUnlocked, true);
});
