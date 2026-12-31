import {test} from "node:test";
import assert from "node:assert/strict";
import {extractRequirements} from "../src/lib/jobs/verification.mjs";
import {evaluateCorroboration,officialPostingFromLink} from "../src/lib/jobs/job-corroboration.mjs";

const now = new Date("2026-12-31T09:00:00Z");
const url = "https://jobs.smartrecruiters.com/AccorHotel/744000169195525-chef";
const official = officialPostingFromLink(url);
const item = {company:"Accor",title:"Chef",city:"Paris",country:"France"};
const payload = {id:"744000169195525",name:"Chef",company:{name:"Accor"},location:{city:"Paris",country:"fr"},
  postingUrl:url,applyUrl:url+"?oga=true",releasedDate:"2026-12-20T09:00:00Z",applicationDeadline:"2027-01-05T09:00:00Z"};

test("corroboration accepts a specific official posting without contacting a mirror URL", () => {
  assert.deepEqual(official,{source:"smartrecruiters",external_id:"AccorHotel:744000169195525",source_url:url});
  assert.equal(officialPostingFromLink("https://jobs.smartrecruiters.com/AccorHotel"),null);
  assert.equal(officialPostingFromLink("https://example.org/AccorHotel/744000169195525"),null);
  assert.deepEqual(evaluateCorroboration(item,official,200,payload,now),{
    outcome:"corroborated",publication:"2026-12-20T09:00:00.000Z",deadline:"2027-01-05T09:00:00.000Z",
    application:url+"?oga=true",canonical:url+"?oga=true"});
});

test("missing evidence, contradicting dates and different requisitions stay unapproved", () => {
  assert.equal(evaluateCorroboration(item,official,200,{...payload,releasedDate:null},now).outcome,"undated");
  assert.equal(evaluateCorroboration({...item,title:"Manager"},official,200,payload,now).outcome,"conflicting");
  assert.equal(evaluateCorroboration({...item,country:"Italy"},official,200,payload,now).outcome,"conflicting");
  assert.equal(evaluateCorroboration({...item,expires_at:"2027-02-01T09:00:00Z"},official,200,payload,now).outcome,"conflicting");
  assert.equal(evaluateCorroboration(item,official,200,{...payload,applyUrl:"https://jobs.smartrecruiters.com/AccorHotel"},now).outcome,"conflicting");
  assert.equal(evaluateCorroboration(item,official,200,{...payload,status:"withdrawn"},now).outcome,"official-closed");
  assert.equal(evaluateCorroboration(item,official,200,{...payload,applicationDeadline:"2026-12-22T09:00:00Z"},now).outcome,"official-closed");
  assert.equal(evaluateCorroboration(item,official,429,null,now).outcome,"unavailable");
  assert.equal(evaluateCorroboration({...item,expires_at:"2026-12-30T09:00:00Z"},official,200,
    {...payload,applicationDeadline:null},now).outcome,"publisher-expired");
  assert.equal(evaluateCorroboration({...item,city:"Remote",country:"Location not specified"},official,200,payload,now).outcome,"corroborated");
});

test("explicit language and work authorization clauses are surfaced without treating preferences as mandatory", () => {
  const extracted = extractRequirements({description:"You must be fluent in French. English proficiency is required. Applicants must be legally authorized to work in the US. Fluency in Portuguese is preferred.",location:"New York"});
  assert.deepEqual(extracted.languages,["french","english"]);
  assert.deepEqual(extracted.workAuthorization,["united states"]);
  assert.equal(extracted.requiresReview,true);
  const preferred = extractRequirements({description:"Fluency in Dutch is preferred. Spanish proficiency is optional.",location:"Remote"});
  assert.equal(preferred.languages,undefined);
  assert.equal(preferred.workAuthorization,undefined);
});
