import test from "node:test";
import assert from "node:assert/strict";
import { detectDataMismatches } from "../src/lib/dataMismatch.mjs";
import { extractFacts } from "../src/lib/server/ai/profileFacts.mjs";

test("detectDataMismatches flags identity conflict (Mikrant Patel vs Bhavin Halpati) as critical", () => {
  const approved = {
    personalInfo: { fullName: "Mikrant Patel" },
    professionalSummary: "Software Developer with 2 years experience.",
    education: [{ degree: "B.Tech", institution: "GTU" }],
  };
  const incoming = [
    { _uid: "1", path: "personalInfo.fullName", proposedValue: "Bhavin Halpati" },
    { _uid: "2", path: "professionalSummary", proposedValue: "My name is Bhavin Halpati. I studied at Naranlala." },
  ];
  const result = detectDataMismatches(incoming, approved);
  assert.equal(result.hasBlockingConflicts, true);
  assert.ok(result.conflicts.some((c) => c.fieldLabel === "Full Name" && c.severity === "critical"));
  assert.ok(result.conflicts.some((c) => c.fieldLabel === "Professional Summary" && c.severity === "critical"));
});

test("detectDataMismatches ignores case differences and equivalent year/month dates", () => {
  const approved = {
    personalInfo: { fullName: "Rahul Patel" },
    education: [{ degree: "B.Tech", institution: "GTU", endDate: "2022" }],
  };
  const incoming = [
    { _uid: "1", path: "personalInfo.fullName", proposedValue: "rahul patel" },
    { _uid: "2", path: "education", proposedValue: { degree: "b.tech", institution: "gtu", endDate: "May 2022" } },
  ];
  const result = detectDataMismatches(incoming, approved);
  assert.equal(result.conflicts.length, 0);
});

test("detectDataMismatches treats overlapping dates and placeholders as warnings", () => {
  const approved = {
    personalInfo: { fullName: "Rahul Patel" },
    workExperience: [{ jobTitle: "Developer", company: "TechNova", startDate: "2022-01", endDate: "2024-06" }],
  };
  const incoming = [
    { _uid: "1", path: "workExperience", proposedValue: { jobTitle: "Consultant", company: "XYZ Company", startDate: "2023-01", endDate: "2024-01" } },
  ];
  const result = detectDataMismatches(incoming, approved);
  assert.equal(result.hasBlockingConflicts, false);
  assert.ok(result.conflicts.some((c) => c.severity === "warning" && /placeholder/i.test(c.reason)));
  assert.ok(result.conflicts.some((c) => c.severity === "warning" && /overlap/i.test(c.reason)));
});

test("extractFacts does not copy mixed-identity text into professionalSummary", () => {
  const mixed = "My name is Mikrant Patel. I work as a Software Engineer. My name is Bhavin Halpati at XYZ Company.";
  const { proposals } = extractFacts(mixed);
  assert.equal(proposals.some((p) => p.path === "professionalSummary"), false);
});
