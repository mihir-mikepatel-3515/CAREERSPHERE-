import assert from "node:assert/strict";
import {test} from "node:test";
import {employerUrl,employerWarnings,extractEmployerFacts,rankEmployerPreparation,summarizeEmployerFit} from "../src/lib/jobs/employer-facts.mjs";
import {classifyOfficialVacancy,officialVacancyRequest,verifiedPostingEvidence} from "../src/lib/jobs/job-verification.mjs";

const site="https://company.example.org/";
const organization=(fields={})=>({"@type":"Organization",name:"Example Co",url:site,...fields});
const markup=(...nodes)=>`<script type="application/ld+json">${JSON.stringify({"@graph":nodes})}</script>`;

test("company facts require the authorized origin, identity and unambiguous structured evidence",()=>{
  const rich=organization({"@type":"Corporation",legalName:"Example Co Ltd",description:"<p>Creates robotics products.</p>",
    foundingDate:"1998-01-01",numberOfEmployees:{value:100},sameAs:["https://www.linkedin.com/company/example"],
    logo:{"url":"https://third-party.example.net/logo.svg"}});
  assert.deepEqual(extractEmployerFacts(markup(organization(),rich),"Example Co",site),{outcome:"verified",
    facts:{description:"Creates robotics products.",type:"Corporation",founded:"1998",size:"100",
      social:["https://www.linkedin.com/company/example"]}});
  assert.equal(extractEmployerFacts(markup(rich,organization({description:"Conflicting facts"})),"Example Co",site).outcome,"conflicting");
  assert.equal(extractEmployerFacts(markup(rich),"Somebody else",site).outcome,"conflicting");
  assert.equal(employerUrl("https://127.0.0.1/"),null);
  assert.equal(employerUrl("https://company.example.org:8443/"),null);
  assert.equal(employerUrl("https://trusted.example.org@company.example.org/"),null);
});

test("safety observations warn about evidence without assigning fraud",()=>{
  const warnings=employerWarnings({status:"pending",name:"Example Co"},{company:"Other Co",verification_status:"conflicting",
    apply_url:"https://tinyurl.com/example",source_url:site+"roles",snippet:"Applicants must pay a processing fee to apply."});
  assert.ok(warnings.some(text=>text.includes("payment")));
  assert.ok(warnings.some(text=>text.includes("different domains")));
  assert.ok(warnings.some(text=>text.includes("name differs")));
  assert.ok(warnings.every(text=>!/fraudulent|scammer/.test(text)));
  assert.ok(employerWarnings(null,{apply_url:"https://xn--bcher-kva.example.org/job"}).some(text=>text.includes("internationalized")));
});

test("profile summary distinguishes confirmed overlap, transferability and unavailable evidence",()=>{
  assert.match(summarizeEmployerFit({},[],0),/no technology evidence/);
  assert.match(summarizeEmployerFit({technologies:["React"]},["React"],0),/profile documents React/);
  assert.match(summarizeEmployerFit({technologies:["Vue"]},[],1),/potentially transferable/);
  assert.match(summarizeEmployerFit({technologies:["Vue"]},[],0),/No direct technology overlap/);
});

test("AI preparation falls back on failures and never prints model-added claims",async()=>{
  const choices=[{topic:"React",text:"Explain how you used React."},{topic:"Products",text:"Review one verified product."}];
  const fallback=await rankEmployerPreparation(choices,{},async()=>{throw new Error("provider down");});
  assert.deepEqual(fallback,{method:"rules",questions:choices.map(item=>item.text)});
  assert.deepEqual(await rankEmployerPreparation(choices,{},async()=>({provider:"gemini",text:'{"ids":[1]}'})),
    {method:"ai",questions:[choices[1].text]});
  assert.deepEqual(await rankEmployerPreparation(choices,{},async()=>({provider:"gemini",text:'{"ids":[9]}'})),fallback);
});

test("DfE detail verification requires matching public vacancy, school and dates",()=>{
  const url="https://teaching-vacancies.service.gov.uk/jobs/test-teacher";
  const job={source:"teaching-vacancies",source_url:url,external_id:"test-teacher",company:"Example School"};
  const row={url,title:"Test Teacher",datePosted:"2026-01-01",validThrough:"2026-01-07T09:00:00Z",hiringOrganization:{name:"Example School"}};
  const now=new Date("2026-01-02T00:00:00Z");
  assert.equal(officialVacancyRequest(job),"https://teaching-vacancies.service.gov.uk/api/v1/jobs/test-teacher.json");
  assert.equal(classifyOfficialVacancy(job,200,row,now),"open");
  assert.equal(classifyOfficialVacancy(job,200,{...row,hiringOrganization:{name:"Unrelated"}},now),"conflicting");
  assert.equal(classifyOfficialVacancy(job,200,{...row,datePosted:"2026-02-31"},now),"unavailable");
  assert.equal(classifyOfficialVacancy(job,200,row,new Date("2026-01-08")),"closed");
  assert.equal(verifiedPostingEvidence(job,row,now).publication,"2026-01-01T00:00:00.000Z");
});
