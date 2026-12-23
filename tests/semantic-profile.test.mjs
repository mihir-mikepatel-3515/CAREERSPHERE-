import test from "node:test";
import assert from "node:assert/strict";
import {
  orderedSkills,
  skillOrderRequest,
  canonicalDegree,
  canonicalSkill,
  canonicalTitle,
  detectRemovalProposals,
  filterAndClassifyProposals,
} from "../src/lib/profileSemantic.js";

test("semantic normalizer equates common tech, title, and degree aliases", () => {
  assert.equal(canonicalSkill("ReactJS"), canonicalSkill("React"));
  assert.equal(canonicalSkill("React.js"), canonicalSkill("React"));
  assert.equal(canonicalSkill("JS"), canonicalSkill("JavaScript"));
  assert.equal(canonicalSkill("TS"), canonicalSkill("TypeScript"));
  assert.equal(canonicalTitle("Full-Stack Developer"), canonicalTitle("Full Stack Developer"));
  assert.equal(canonicalDegree("BCA"), canonicalDegree("Bachelor of Computer Applications"));
});

test("filterAndClassifyProposals ignores unchanged equivalents and surfaces only ADD/UPDATE", () => {
  const existingProfile = {
    personalInfo: { fullName: "Mihir Patel" },
    professionalHeadline: "Frontend Developer",
    technicalSkills: [{ skillName: "React" }, { skillName: "JavaScript" }, { skillName: "HTML" }, { skillName: "CSS" }],
    education: [{ degree: "Bachelor of Computer Applications", institution: "VNSGU" }],
  };

  const incoming = [
    { path: "personalInfo.fullName", fieldLabel: "Full Name", proposedValue: "Mihir Patel" },
    { path: "professionalHeadline", fieldLabel: "Job Title", proposedValue: "Full Stack Developer" },
    { path: "technicalSkills", fieldLabel: "Skill", proposedValue: "ReactJS" },
    { path: "technicalSkills", fieldLabel: "Skill", proposedValue: "JS" },
    { path: "technicalSkills", fieldLabel: "Skill", proposedValue: "TypeScript" },
    { path: "technicalSkills", fieldLabel: "Skill", proposedValue: "Supabase" },
    { path: "education", fieldLabel: "Education", proposedValue: { degree: "BCA", institution: "VNSGU" } },
  ];

  const diff = filterAndClassifyProposals(incoming, existingProfile);
  assert.equal(diff.length, 3);
  assert.equal(diff[0].action, "UPDATE");
  assert.equal(diff[0].oldValue, "Frontend Developer");
  assert.equal(diff[0].proposedValue, "Full Stack Developer");
  assert.equal(diff[1].action, "ADD");
  assert.equal(diff[1].proposedValue.skillName, "TypeScript");
  assert.equal(diff[2].action, "ADD");
  assert.equal(diff[2].proposedValue.skillName, "Supabase");
});

test("detectRemovalProposals proposes DELETE for explicit skill removal", () => {
  const profile = {
    technicalSkills: [{ skillName: "PHP" }, { skillName: "React" }],
  };
  const proposals = detectRemovalProposals("Remove PHP from my skills", profile);
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].action, "DELETE");
  assert.equal(proposals[0].oldValue, "PHP");
});

test("skill order preserves records and rejects stale or duplicate entries", () => {
  const records = [{ skillName: "SQL", id: "1" }, { skillName: "JavaScript", id: "2" }];
  const profile = { technicalSkills: records };
  const request = skillOrderRequest("Move JS first", profile);
  assert.deepEqual(filterAndClassifyProposals([request], profile)[0].proposedValue, ["JavaScript", "SQL"]);
  assert.equal(orderedSkills(records, request.proposedValue)[0], records[1]);
  assert.equal(orderedSkills(records, ["JS", "JavaScript"]), null);
  assert.equal(orderedSkills([...records, "Python"], request.proposedValue), null);
  assert.deepEqual(filterAndClassifyProposals([skillOrderRequest("Move SQL first", profile)], profile), []);
});
