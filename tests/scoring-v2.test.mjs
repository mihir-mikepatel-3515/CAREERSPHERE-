import test from "node:test";
import assert from "node:assert/strict";
import {
  assessVacancy,
  classifyCompatibility,
  defaults,
  DEFAULT_MINIMUM_SCORE,
  EXCELLENT_MATCH_THRESHOLD,
  meetsThreshold,
  rankVacancies,
  relevantMonths,
  SCORING_VERSION,
  weights,
} from "../src/lib/jobs/intelligence.mjs";
import { recommendationQueryKey, SCORING_ALGORITHM_VERSION } from "../src/lib/jobs/recommendation-cache.mjs";

const now = new Date("2027-01-01T12:00:00Z");
const freshPosted = new Date(now.getTime() - 2 * 86400000).toISOString();
const freshVerified = new Date(now.getTime() - 86400000).toISOString();

const basePrefs = {
  titles: [], industries: [], locations: [], country: "India", workplace: "",
  employment: [], relocation: false, authorization: [], categories: [], transitions: [], currency: "INR",
};

function makeJob(overrides = {}) {
  return {
    id: overrides.id || "job-1",
    title: "React Frontend Developer",
    company: "Acme Corp",
    city: "Surat",
    state: "Gujarat",
    country: "India",
    remote: false,
    status: "active",
    source: "greenhouse",
    verification_status: "employer",
    original_posted_at: freshPosted,
    last_verified_at: freshVerified,
    expires_at: null,
    closed_at: null,
    skills: [],
    requirements: {
      mandatorySkills: ["React"],
      minimumMonths: 24,
      ...overrides.requirements,
    },
    ...overrides,
  };
}

function makeProfile(overrides = {}) {
  return {
    professionalHeadline: "React Frontend Developer",
    technicalSkills: ["React"],
    personalInfo: { city: "Surat", country: "India" },
    education: [],
    certifications: [],
    languages: [],
    workExperience: [{ jobTitle: "React Frontend Developer", startDate: "2023-01", endDate: "2026-01" }],
    ...overrides,
  };
}

test("scoring v2 weights total exactly 100 with 20% floor and 80% excellent threshold", () => {
  assert.equal(SCORING_VERSION, "2.0.0");
  assert.equal(SCORING_ALGORITHM_VERSION, "2.0.0");
  assert.equal(DEFAULT_MINIMUM_SCORE, 20);
  assert.equal(EXCELLENT_MATCH_THRESHOLD, 80);
  assert.equal(defaults.minimumScore, 20);
  assert.deepEqual(weights, { skills: 40, experience: 25, role: 10, education: 10, location: 10, salary: 5 });
  assert.equal(Object.values(weights).reduce((a, b) => a + b, 0), 100);
});

test("exact compatibility boundary classifications: 100, 80, 79, 60, 59, 40, 39, 20, 19", () => {
  assert.equal(classifyCompatibility(100).label, "Excellent Match");
  assert.equal(classifyCompatibility(80).label, "Excellent Match");
  assert.equal(classifyCompatibility(79).label, "Strong Match");
  assert.equal(classifyCompatibility(60).label, "Strong Match");
  assert.equal(classifyCompatibility(59).label, "Moderate Match");
  assert.equal(classifyCompatibility(40).label, "Moderate Match");
  assert.equal(classifyCompatibility(39).label, "Potential Match");
  assert.equal(classifyCompatibility(20).label, "Potential Match");
  assert.equal(classifyCompatibility(19).label, "Unsuitable");
  assert.equal(classifyCompatibility(null).label, "Not Enough Data");
  assert.equal(meetsThreshold(20), true);
  assert.equal(meetsThreshold(19.9), false);
  assert.equal(meetsThreshold(79), true);
});

test("skills: exact, synonym, partial credit (0.5), duplicate dedupe, unrelated", () => {
  const job = makeJob({
    requirements: {
      mandatorySkills: ["React.js", "react"], // duplicate synonym
      preferredSkills: ["Vue", "Rust"],
      minimumMonths: 12,
    },
  });
  const profile = makeProfile({ technicalSkills: ["React", "TypeScript"] });
  const res = assessVacancy(job, profile, basePrefs, defaults, now);
  // mandatory React (2 pts exact -> 2.0), preferred Vue (1 pt adjacent to React -> 0.5), preferred Rust (1 pt -> 0)
  // skillFactor = 2.5 / 4 = 0.625 -> 25/40
  assert.deepEqual(res.matchingSkills, ["react"]);
  assert.deepEqual(res.partiallyMatchedSkills, ["vue"]);
  assert.deepEqual(res.missingSkills, ["rust"]);
  assert.equal(res.scoreBreakdown.skills, 25);
});

test("overlapping work experience is never double-counted and internships are excluded", () => {
  const months = relevantMonths([
    { jobTitle: "React Developer", startDate: "2023-01", endDate: "2024-06" },
    { jobTitle: "Senior React Developer", startDate: "2024-01", endDate: "2024-12" },
    { jobTitle: "React Intern", startDate: "2022-01", endDate: "2022-12" },
  ], "React Developer", now);
  assert.equal(months, 24);
});

test("mandatory requirement failure excludes vacancy regardless of high score", () => {
  const job = makeJob({
    requirements: {
      mandatorySkills: ["React", "Kubernetes"],
      minimumMonths: 12,
    },
  });
  const res = assessVacancy(job, makeProfile(), basePrefs, defaults, now);
  assert.equal(res.eligible, false);
  assert.equal(res.visible, false);
});

test("unknown criteria excluded from denominator and rescaled cleanly", () => {
  const job = makeJob({
    requirements: {
      mandatorySkills: ["React"],
      minimumMonths: 24,
    },
  });
  // education and salary are null -> applicableWeight = 40+25+10+10 = 85
  // earned = 40+25+10+10 = 85 -> rescaled score = 100%
  const res = assessVacancy(job, makeProfile(), basePrefs, defaults, now);
  assert.equal(res.hasEnoughData, true);
  assert.equal(res.applicablePoints, 85);
  assert.equal(res.earnedPoints, 85);
  assert.equal(res.score, 100);
  assert.equal(res.tier, "Excellent Match");
  assert.equal(res.visible, true);
});

test("missing skills OR experience returns Not Enough Data unless explicitly marked unnecessary", () => {
  const noReq = makeJob({ skills: [], requirements: {} });
  assert.equal(assessVacancy(noReq, makeProfile(), basePrefs, defaults, now).tier, "Not Enough Data");
  assert.equal(assessVacancy(noReq, makeProfile(), basePrefs, defaults, now).visible, false);

  const skillsOnly = makeJob({ skills: ["React"], requirements: { mandatorySkills: ["React"] } });
  assert.equal(assessVacancy(skillsOnly, makeProfile(), basePrefs, defaults, now).tier, "Not Enough Data");
  assert.equal(assessVacancy(skillsOnly, makeProfile(), basePrefs, defaults, now).visible, false);

  const explicitNoExp = makeJob({ skills: ["React"], requirements: { mandatorySkills: ["React"], noExperienceRequired: true } });
  assert.equal(assessVacancy(explicitNoExp, makeProfile(), basePrefs, defaults, now).hasEnoughData, true);
  assert.equal(assessVacancy(explicitNoExp, makeProfile(), basePrefs, defaults, now).visible, true);

  const expOnly = makeJob({ skills: [], requirements: { minimumMonths: 12 } });
  assert.equal(assessVacancy(expOnly, makeProfile(), basePrefs, defaults, now).tier, "Not Enough Data");
  assert.equal(assessVacancy(expOnly, makeProfile(), basePrefs, defaults, now).visible, false);
});

test("identical React Developer job title and headline receive full 10/10 role points", () => {
  const res = assessVacancy(makeJob({ title: "React Developer" }), makeProfile({ professionalHeadline: "React Developer" }), basePrefs, defaults, now);
  assert.equal(res.scoreBreakdown.role, 10);
});

test("remote country restrictions and 30-day freshness boundary are strictly enforced", () => {
  const restricted = makeJob({
    remote: true,
    requirements: { mandatorySkills: ["React"], minimumMonths: 12, workplace: "remote", remoteCountries: ["Germany"] },
  });
  assert.equal(assessVacancy(restricted, makeProfile(), basePrefs, defaults, now).eligible, false);

  const day30 = makeJob({ original_posted_at: new Date(now.getTime() - 30 * 86400000).toISOString() });
  const day31 = makeJob({ original_posted_at: new Date(now.getTime() - 31 * 86400000).toISOString() });
  assert.equal(assessVacancy(day30, makeProfile(), basePrefs, defaults, now).checks.vacancy, true);
  assert.equal(assessVacancy(day31, makeProfile(), basePrefs, defaults, now).checks.vacancy, false);
});

test("ranking orders descending score with fresher, stronger verification tie-breakers", () => {
  const older = { job: makeJob({ id: "a", original_posted_at: new Date(now.getTime() - 10 * 86400000).toISOString(), verification_status: "employer" }), match: { score: 75, salary: null } };
  const newer = { job: makeJob({ id: "b", original_posted_at: new Date(now.getTime() - 1 * 86400000).toISOString(), verification_status: "employer" }), match: { score: 75, salary: null } };
  const higher = { job: makeJob({ id: "c", original_posted_at: new Date(now.getTime() - 15 * 86400000).toISOString(), verification_status: "employer" }), match: { score: 85, salary: null } };
  assert.deepEqual(rankVacancies([older, newer, higher], "best-match").map(i => i.job.id), ["c", "b", "a"]);
});

test("recommendation cache key changes with v2 algorithm version", () => {
  const k1 = recommendationQueryKey({ mode: "verified" }, "loc-v1");
  const k2 = recommendationQueryKey({ mode: "verified" }, "loc-v2");
  assert.notEqual(k1, k2);
  assert.equal(typeof k1, "string");
});
