import assert from "node:assert/strict";
import {test} from "node:test";
import {documentedRequirements,groupRequirementFindings,validatedRequirementProposals} from "../src/lib/jobs/requirement-evidence.mjs";

test("explicit mandatory lists and duration ranges yield grounded structured requirements", () => {
  const description = "Required skills: React, PostgreSQL. Preferred skills: Redis. 2–4 years of professional experience is required. Required certifications: PMP.";
  assert.deepEqual(groupRequirementFindings(documentedRequirements(description)),{
    mandatorySkills:["React","PostgreSQL"],preferredSkills:["Redis"],minimumMonths:24,maximumMonths:48,certifications:["PMP"],
  });
  assert.deepEqual(groupRequirementFindings(documentedRequirements("Required skills: React or Vue. Three months of apprenticeship preferred.")),{});
});

test("AI findings with invented quotations, numbers or mandatory labels are rejected", () => {
  const description = "At least 2 years of relevant experience are required. React experience is preferred. PMP certification is mandatory. PostgreSQL is mandatory.";
  const accepted = {field:"certifications",value:"PMP",quote:"PMP certification is mandatory."};
  assert.deepEqual(validatedRequirementProposals(description,[
    accepted,
    {field:"certifications",value:"AWS",quote:"AWS certification is mandatory."},
    {field:"mandatorySkills",value:"SQL",quote:"PostgreSQL is mandatory."},
    {field:"mandatorySkills",value:"React",quote:"React experience is preferred."},
    {field:"minimumMonths",value:"120",quote:"At least 2 years of relevant experience are required."},
  ]),[accepted]);
});
