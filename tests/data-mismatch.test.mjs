import test from "node:test";
import assert from "node:assert/strict";
import { detectDataMismatches } from "../src/lib/dataMismatch.mjs";

const approvedProfile = {
  personalInfo: {
    fullName: "Mihir Patel",
    email: "mihir@example.com",
    mobile: "+91 9876543210",
  },
  professionalSummary: "Full Stack Developer building React and Node.js applications.",
  workExperience: [
    {
      jobTitle: "Full Stack Developer",
      company: "CareerSphere",
      startDate: "January 2018",
      endDate: "December 2020",
    },
  ],
  education: [
    {
      degree: "Bachelor of Engineering",
      institution: "Gujarat Technological University",
      startDate: "2014",
      endDate: "2018",
    },
  ],
  internshipsTraining: [],
};

test("detects cross-type overlap between work experience and training (2018-2020 vs 2018-2019)", () => {
  const incoming = [
    {
      _uid: "trn-1",
      path: "internshipsTraining",
      proposedValue: {
        title: "Software Development Training",
        organization: "Tech Academy",
        startDate: "January 2018",
        endDate: "December 2019",
      },
    },
  ];
  const { hasBlockingConflicts, conflicts } = detectDataMismatches(incoming, approvedProfile);
  assert.equal(hasBlockingConflicts, false);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].severity, "warning");
  assert.equal(conflicts[0].canAcceptBoth, true);
  assert.match(conflicts[0].reason, /overlap/i);
});

test("detects blocking identity, email, and invalid date range conflicts", () => {
  const incoming = [
    { _uid: "n1", path: "personalInfo.fullName", proposedValue: "Rohan Mehta" },
    { _uid: "e1", path: "personalInfo.email", proposedValue: "rohan@other.com" },
    {
      _uid: "d1",
      path: "workExperience",
      proposedValue: { jobTitle: "Engineer", company: "X", startDate: "2023-05", endDate: "2022-01" },
    },
  ];
  const { hasBlockingConflicts, conflicts } = detectDataMismatches(incoming, approvedProfile);
  assert.equal(hasBlockingConflicts, true);
  assert.equal(conflicts.filter((c) => c.severity === "critical").length, 3);
});

test("detects exact duplicate work experience record", () => {
  const incoming = [
    {
      _uid: "dup-1",
      path: "workExperience",
      proposedValue: {
        jobTitle: "full stack developer",
        company: "careersphere",
        startDate: "January 2018",
        endDate: "December 2020",
      },
    },
  ];
  const { conflicts } = detectDataMismatches(incoming, approvedProfile);
  assert.equal(conflicts.length, 1);
  assert.match(conflicts[0].fieldLabel, /Duplicate Work Experience/);
  assert.equal(conflicts[0].canAcceptBoth, false);
});

test("detects phone number mismatch warning", () => {
  const incoming = [
    { _uid: "p1", path: "personalInfo.mobile", proposedValue: "+91 1234567890" },
  ];
  const { hasBlockingConflicts, conflicts } = detectDataMismatches(incoming, approvedProfile);
  assert.equal(hasBlockingConflicts, false);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].fieldLabel, "Phone Number");
});
