import {test} from "node:test";
import assert from "node:assert/strict";
import {extractRequirements} from "../src/lib/jobs/verification.mjs";
import {discoverEmployerPostings,evaluateCorroboration,officialPostingFromLink} from "../src/lib/jobs/job-corroboration.mjs";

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
    application:url+"?oga=true",canonical:url+"?oga=true",company:"Accor",title:"Chef",city:"Paris",country:"fr",requisition:"744000169195525",officialDescription:"",requirementsVersion:null,suggestedRequirements:{}});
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

test("native employer formats require exact postings and documented publication dates", () => {
  const leverId = "8befaec7-bb9f-4cf3-a48c-46b5e3886bf3";
  const ashbyId = "f05882b9-9e4c-403a-84ce-3afc0a4c55ca";
  const leverUrl = "https://jobs.eu.lever.co/zoox/" + leverId;
  const ashbyUrl = "https://jobs.ashbyhq.com/openai/" + ashbyId;
  const lever = officialPostingFromLink(leverUrl + "/apply");
  const ashby = officialPostingFromLink(ashbyUrl + "/application");
  assert.equal(lever.source_url,leverUrl);
  assert.equal(ashby.source_url,ashbyUrl);
  assert.equal(officialPostingFromLink("https://jobs.lever.co/zoox"),null);
  const priorLever = process.env.LEVER_BOARDS;
  const priorAshby = process.env.ASHBY_BOARDS;
  process.env.LEVER_BOARDS = "zoox:Zoox";
  process.env.ASHBY_BOARDS = "openai:OpenAI";
  try {
    const leverPosting = {id:leverId,text:"Engineer",hostedUrl:leverUrl,applyUrl:leverUrl+"/apply",createdAt:now.getTime()};
    assert.equal(evaluateCorroboration({title:"Engineer",company:"Zoox"},lever,200,leverPosting,now).outcome,"undated");
    assert.equal(evaluateCorroboration({title:"Engineer",company:"Other employer"},lever,200,leverPosting,now).outcome,"unconfigured-employer");
    const ashbyJob = {title:"Engineer",company:"OpenAI"};
    const ashbyPosting = {id:ashbyId,title:"Engineer",jobUrl:ashbyUrl,applyUrl:ashbyUrl+"/application",
      publishedAt:"2026-12-30T20:00:00Z",descriptionPlain:"You must be fluent in French."};
    const evaluate = row => evaluateCorroboration(ashbyJob,ashby,200,{jobs:[row]},now);
    const evidence = evaluate(ashbyPosting);
    assert.equal(evidence.outcome,"corroborated");
    assert.equal(evidence.deadline,null);
    assert.equal(evidence.application,ashbyPosting.applyUrl);
    assert.deepEqual(evidence.suggestedRequirements.languages,["french"]);
    assert.equal(evaluate({...ashbyPosting,isListed:false}).outcome,"official-closed");
    assert.equal(evaluate({...ashbyPosting,applyUrl:"https://jobs.ashbyhq.com/openai"}).outcome,"conflicting");
    assert.equal(evaluateCorroboration(ashbyJob,ashby,404,null,now).outcome,"unavailable");
  } finally {
    if (priorLever===undefined) delete process.env.LEVER_BOARDS;
    else process.env.LEVER_BOARDS = priorLever;
    if (priorAshby===undefined) delete process.env.ASHBY_BOARDS;
    else process.env.ASHBY_BOARDS = priorAshby;
  }
});

test("discovery surfaces a publisher's exact ATS reference without treating a board homepage as proof", async () => {
  const posting = "https://jobs.ashbyhq.com/zencastr/c4c91cc0-c5f9-4773-ab04-d239f9455aee";
  const result = await discoverEmployerPostings({
    from:() => ({
      select:fields => fields.startsWith("source,title") ? {
        eq:() => ({maybeSingle:async () => ({data:{source:"jobicy",source_content:{
          description:"See https://jobs.ashbyhq.com/zencastr and apply at "+posting+".",
        }}})}),
      } : Object.assign(Object.create(null),{
        eq() { return this; },in() { return this; },order() { return this; },
        limit:async () => ({data:[]}),
      }),
    }),
  },"unused-fixture-id");
  assert.deepEqual(result.suggestions,[{link:posting,provider:"ashby",requisition:"c4c91cc0-c5f9-4773-ab04-d239f9455aee",canonicalMatch:false}]);
});
