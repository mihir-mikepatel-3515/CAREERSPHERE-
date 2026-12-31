import test from "node:test";
import assert from "node:assert/strict";
import {
  computeJobMatch,
  normalizeComparableSalary,
  sortJobs,
  IRRELEVANCE_CAP,
} from "../src/lib/jobs/match-score.mjs";

const JOBS = [
  {
    id: "job-fsd",
    title: "Full Stack Developer",
    company: "Sens Edge Technologies",
    city: "Surat",
    state: "Gujarat",
    skills: ["React.js", "Next.js", "TypeScript", "Node.js", "PostgreSQL"],
    experienceLevel: "junior",
    salary: "₹8–12 LPA",
    postedAt: "2026-12-20T10:00:00Z",
  },
  {
    id: "job-duty",
    title: "Duty Engineer",
    company: "Grand Hotel",
    city: "Ahmedabad",
    state: "Gujarat",
    skills: ["HVAC", "Boiler Operations", "Maintenance", "Teamwork"],
    experienceLevel: "mid",
    salary: "₹30,000 per month",
    postedAt: "2026-12-26T10:00:00Z",
  },
  {
    id: "job-guest",
    title: "Guest Service Associate - F&B Service",
    company: "Royal Resort",
    city: "Vadodara",
    state: "Gujarat",
    skills: ["Guest Service", "Food and Beverage", "Hotel Operations"],
    experienceLevel: "fresher",
    salary: "Negotiable",
    postedAt: "2026-12-27T10:00:00Z",
  },
  {
    id: "job-acc",
    title: "Senior Accountant",
    company: "Patel & Co",
    city: "Navsari",
    state: "Gujarat",
    skills: ["Tally Prime", "GST", "Financial Reporting", "MS Excel"],
    experienceLevel: "mid",
    salary: "₹6 LPA",
    postedAt: "2026-12-25T10:00:00Z",
  },
  {
    id: "job-intern",
    title: "React Developer Intern",
    company: "Surat Web Studio",
    city: "Surat",
    state: "Gujarat",
    skills: ["React", "JavaScript", "CSS"],
    experienceLevel: "internship",
    salary: "₹15,000 per month",
    postedAt: "2026-12-24T10:00:00Z",
  },
];

test("Profile A (Full Stack Developer) ranks software roles above Duty Engineer and Guest Service", () => {
  const profileA = {
    professionalHeadline: "Full Stack Developer",
    careerPreferences: { targetRole: "Full Stack Developer", preferredLocations: ["Gujarat"] },
    technicalSkills: [{ skillName: "React" }, { skillName: "Next.js" }, { skillName: "TypeScript" }, { skillName: "Node.js" }, { skillName: "PostgreSQL" }],
    workExperience: [{ jobTitle: "Full Stack Developer", startDate: "2024-01-01", endDate: "2026-01-01" }],
    education: [{ degree: "B.Tech", fieldOfStudy: "Computer Engineering" }],
    personalInfo: { state: "Gujarat" },
  };
  const scored = JOBS.map((j) => ({ ...j, match: computeJobMatch(j, profileA) }));
  const sorted = sortJobs(scored, "best-match", { profile: profileA });
  assert.equal(sorted[0].id, "job-fsd");
  assert.ok(sorted[0].match.matchScore >= 70);
  const duty = scored.find((j) => j.id === "job-duty");
  const guest = scored.find((j) => j.id === "job-guest");
  assert.ok(duty.match.matchScore <= IRRELEVANCE_CAP, `Duty Engineer should be capped <= ${IRRELEVANCE_CAP}, got ${duty.match.matchScore}`);
  assert.ok(guest.match.matchScore <= IRRELEVANCE_CAP, `Guest Service should be capped <= ${IRRELEVANCE_CAP}, got ${guest.match.matchScore}`);
});

test("Profile B (Accountant) ranks accounting roles first", () => {
  const profileB = {
    technicalSkills: [{ skillName: "Tally" }, { skillName: "GST" }, { skillName: "Accounting" }, { skillName: "Excel" }],
    careerPreferences: { targetRole: "Accountant" },
  };
  const scored = JOBS.map((j) => ({ ...j, match: computeJobMatch(j, profileB) }));
  const sorted = sortJobs(scored, "best-match", { profile: profileB });
  assert.equal(sorted[0].id, "job-acc");
  assert.ok(sorted[0].match.matchScore >= 60);
});

test("Profile C (Hospitality) ranks hospitality roles first", () => {
  const profileC = {
    technicalSkills: [{ skillName: "Guest Service" }, { skillName: "Hotel Operations" }, { skillName: "Food and Beverage Service" }],
    careerPreferences: { targetRole: "Guest Service Associate" },
  };
  const scored = JOBS.map((j) => ({ ...j, match: computeJobMatch(j, profileC) }));
  const sorted = sortJobs(scored, "best-match", { profile: profileC });
  assert.equal(sorted[0].id, "job-guest");
});

test("Profile D (Fresher) matches internship / entry roles appropriately", () => {
  const profileD = {
    education: [{ degree: "BCA", fieldOfStudy: "Computer Applications" }],
    technicalSkills: [{ skillName: "React" }, { skillName: "JavaScript" }],
  };
  const internMatch = computeJobMatch(JOBS.find((j) => j.id === "job-intern"), profileD);
  assert.ok(internMatch.matchScore >= 40);
});

test("Profile E (Empty Profile) returns null scores and defaults Best Match to Newest First", () => {
  const scored = JOBS.map((j) => ({ ...j, match: computeJobMatch(j, {}) }));
  assert.ok(scored.every((j) => j.match.matchScore === null));
  const sorted = sortJobs(scored, "best-match", { profile: {} });
  assert.equal(sorted[0].id, "job-guest"); // newest postedAt 2026-12-27
});

test("Profile F (Career Changer) prioritizes explicit target role over historical experience", () => {
  const profileF = {
    careerPreferences: { targetRole: "Full Stack Developer" },
    technicalSkills: [{ skillName: "React" }, { skillName: "TypeScript" }],
    workExperience: [{ jobTitle: "Accountant", startDate: "2020-01-01", endDate: "2024-01-01" }],
  };
  const fsd = computeJobMatch(JOBS[0], profileF);
  const acc = computeJobMatch(JOBS[3], profileF);
  assert.ok(fsd.matchScore > acc.matchScore);
});

test("Skill normalization preserves distinctions: Java vs JavaScript, C vs C++, SQL vs NoSQL, React Native vs React", () => {
  const jsProfile = { technicalSkills: [{ skillName: "JavaScript" }, { skillName: "SQL" }, { skillName: "React" }] };
  const javaJob = { id: "j1", title: "Backend Dev", skills: ["Java", "NoSQL", "React Native", "C++"] };
  const res = computeJobMatch(javaJob, jsProfile);
  assert.equal(res.matchedSkills.length, 0);
});

test("Salary normalization handles monthly, LPA, ranges, and puts Negotiable at bottom in both directions", () => {
  assert.equal(normalizeComparableSalary({ salary: "₹30,000 per month" }), 360000);
  assert.equal(normalizeComparableSalary({ salary: "₹6 LPA" }), 600000);
  assert.equal(normalizeComparableSalary({ salary: "₹8–12 LPA" }), 1000000);
  assert.equal(normalizeComparableSalary({ salary: "Negotiable" }), null);

  const desc = sortJobs(JOBS, "salary-desc");
  assert.equal(desc[0].id, "job-fsd");
  assert.equal(desc[desc.length - 1].id, "job-guest");

  const asc = sortJobs(JOBS, "salary-asc");
  assert.equal(asc[0].id, "job-intern");
  assert.equal(asc[asc.length - 1].id, "job-guest");
});

test("compatibility gaps show only published skills absent from the profile", () => {
  const result = computeJobMatch({ title: "Engineer", skills: ["JavaScript", "Postgres", "POSTGRES"],
    description: "Other experience preferred." }, { technicalSkills: ["JavaScript"] });
  assert.deepEqual(result.skillsNotInProfile, ["Postgres"]);
  assert.deepEqual(result.matchedSkills, ["JavaScript"]);
});
