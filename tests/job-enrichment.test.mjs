import assert from "node:assert/strict";
import { test } from "node:test";
import { ingestionEvidence } from "../src/lib/jobs/verification.mjs";
import { classifyOfficialVacancy, officialVacancyRequest } from "../src/lib/jobs/job-verification.mjs";

const official = {
  source:"jobtech", external_id:"12345678", company:"Example Employer",
  source_url:"https://arbetsformedlingen.se/platsbanken/annonser/12345678",
};
const detail = {id:"12345678",removed:false,headline:"Developer",employer:{name:official.company}};

test("official verification uses fixed API hosts and the source identity", () => {
  assert.equal(officialVacancyRequest(official),"https://jobsearch.api.jobtechdev.se/ad/12345678");
  assert.equal(officialVacancyRequest({...official,source_url:"https://example.org/listings/12345678"}),null);
  assert.equal(officialVacancyRequest({...official,external_id:"12345679"}),null);
  const employer = {source:"greenhouse",external_id:"team:1234",source_url:"https://job-boards.greenhouse.io/team/jobs/1234"};
  assert.equal(officialVacancyRequest(employer),"https://boards-api.greenhouse.io/v1/boards/team/jobs/1234");
  assert.equal(classifyOfficialVacancy(employer,200,{id:1234,title:"Developer",absolute_url:"https://job-boards.greenhouse.io/team"}),"conflicting");
});

test("official detail recognizes HTTP 200 closure but leaves temporary outages indeterminate", () => {
  assert.equal(classifyOfficialVacancy(official,200,detail),"open");
  assert.equal(classifyOfficialVacancy(official,200,{...detail,removed:true}),"closed");
  assert.equal(classifyOfficialVacancy(official,200,{...detail,employer:{name:"Different employer"}}),"conflicting");
  assert.equal(classifyOfficialVacancy(official,200,null),"unavailable");
  assert.equal(classifyOfficialVacancy(official,429,null),"unavailable");
  assert.equal(classifyOfficialVacancy(official,503,null),"unavailable");
});

test("a different vacancy on the same employer board is not trusted as the application destination", () => {
  const posting = {source:"ashby",externalId:"example:posting-one",sourceUrl:"https://jobs.ashbyhq.com/example/posting-one"};
  const approved = ingestionEvidence({...posting,applyUrl:posting.sourceUrl+"/application"},new Date());
  const mismatched = ingestionEvidence({...posting,applyUrl:"https://jobs.ashbyhq.com/example/posting-two"},new Date());
  assert.equal(approved.verification_status,"employer");
  assert.equal(mismatched.verification_status,"pending");
});
