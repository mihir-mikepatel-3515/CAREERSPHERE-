import {test} from "node:test";
import assert from "node:assert/strict";
import {employerPostingPolicies,evaluateEmployerMarkup,isPublicEmployerAddress,postingPolicy,readEmployerMarkup} from "../src/lib/jobs/employer-jobposting.mjs";

const origin = "https://careers.example.org";
const companyOrigin = "https://example.org";
const company = "Example Employer";
const link = origin+"/jobs/req-123";
const [policy] = employerPostingPolicies(JSON.stringify([{company,companyOrigin,origin,pathPrefix:"/jobs/"}]));
const now = new Date("2026-12-31T09:00:00Z");
const posting = {"@type":"JobPosting",title:"Engineer",url:link,hiringOrganization:{name:company,sameAs:companyOrigin},
  datePosted:"2026-12-23",validThrough:"2027-01-20T12:00:00Z",directApply:true,
  jobLocation:{address:{addressLocality:"Surat",addressCountry:"IN"}},identifier:{value:"REQ-123"}};
const evaluate = (data,heading = "") => evaluateEmployerMarkup(link,policy,{
  status:200,html:heading + '<script type="application/ld+json">'+JSON.stringify({"@graph":data})+"</script>",
},now);

test("employer-hosted JobPosting evidence is confined to configured company and page scope", async () => {
  assert.equal(postingPolicy(link,company,[policy]),policy);
  assert.equal(postingPolicy(origin+"/jobs/",company,[policy]),null);
  assert.equal(postingPolicy(origin+"/resources/req-123",company,[policy]),null);
  assert.equal(postingPolicy(link,"Unrelated employer",[policy]),null);
  assert.equal(postingPolicy("https://other.example.org/jobs/req-123",company,[policy]),null);
  assert.deepEqual(await readEmployerMarkup(origin+"/news/req-123",policy),{status:0});
  for (const address of ["127.0.0.1","10.1.2.3","169.254.169.254","192.168.1.5","::1"]) {
    assert.equal(isPublicEmployerAddress(address),false);
  }
  assert.equal(isPublicEmployerAddress("8.8.8.8"),true);
  const facts = evaluate([posting]);
  assert.equal(facts.outcome,"open");
  assert.equal(facts.requisition,"REQ-123");
  assert.equal(facts.application,link);
  assert.equal(facts.publication,"2026-12-23T00:00:00.000Z");
  assert.equal(facts.deadline,"2027-01-20T12:00:00.000Z");
  assert.equal(facts.city,"Surat");
});

test("ambiguous, expired, incomplete and inaccessible employer pages never verify", () => {
  assert.equal(evaluate([posting,posting]).outcome,"conflicting");
  assert.equal(evaluate([{...posting,url:origin}]).outcome,"conflicting");
  assert.equal(evaluate([{...posting,hiringOrganization:{name:company,sameAs:"https://elsewhere.org"}}]).outcome,"conflicting");
  assert.equal(evaluate([{...posting,datePosted:"2026-11-31"}]).outcome,"undated");
  assert.equal(evaluate([{...posting,directApply:false}]).outcome,"unavailable");
  assert.equal(evaluate([{...posting,validThrough:null}]).outcome,"unavailable");
  assert.equal(evaluate([{...posting,validThrough:"2026-12-30"}]).outcome,"official-closed");
  assert.equal(evaluate([],"<h1>This position is closed</h1>").outcome,"official-closed");
  for (const [status,outcome] of [[302,"conflicting"],[410,"official-closed"],[403,"unavailable"],[429,"unavailable"]]) {
    assert.equal(evaluateEmployerMarkup(link,policy,{status},now).outcome,outcome);
  }
});

test("the authorized Teaching Vacancies format verifies only a single job-specific application form", () => {
  const service = "https://teaching-vacancies.service.gov.uk";
  const url = service+"/jobs/fixture";
  const form = '<form method="post" action="/jobseekers/7520b54f-d21e-4767-b9b5-8cb9d14041c1/job_application/start"><button type="submit">Apply for this job</button></form>';
  const permitted = {...policy,origin:service};
  const markup = '<script type="application/ld+json">'+JSON.stringify({...posting,url,directApply:false})+"</script>";
  assert.equal(evaluateEmployerMarkup(url,permitted,{status:200,html:markup+form},now).outcome,"open");
  assert.equal(evaluateEmployerMarkup(url,permitted,{status:200,html:markup+form.replace("/start","/other")},now).outcome,"unavailable");
  const unrelated = form.replace("7520b54f","1520b54f");
  assert.equal(evaluateEmployerMarkup(url,permitted,{status:200,html:markup+form+unrelated},now).outcome,"unavailable");
});
