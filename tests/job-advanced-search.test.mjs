import assert from "node:assert/strict";
import {test} from "node:test";
import {equivalentSearches, sponsorshipEvidence, uniqueRankedVacancies} from "../src/lib/jobs/advanced-search.mjs";
import {matchesStrictFilters, parseJobQuery, rankVacancies, verificationPriority, meetsThreshold, settingsSchema, defaults} from "../src/lib/jobs/intelligence.mjs";
import {normalizeCandidateSearch} from "../src/lib/jobs/search-core.mjs";

const make = (id,score,search_relevance,original_posted_at,km,salary,canonical_url) => ({
  job:{id,search_relevance,original_posted_at,km,canonical_url,verification_status:"employer",currency:"INR"},
  match:{score,salary},
});

test("equivalent titles preserve any other query terms and respect Admin configuration",()=>{
  const variants = equivalentSearches("Senior frontend engineer React");
  assert.ok(variants.includes("senior frontend developer react"));
  assert.ok(variants.every(value=>value.startsWith("senior ") && value.endsWith(" react")));
  assert.deepEqual(equivalentSearches("Frontend engineer",false),[]);
  assert.deepEqual(parseJobQuery("Frontend engineer in Surat"),{title:"Frontend engineer",city:"surat"});
  assert.deepEqual(settingsSchema.parse({...defaults,search:undefined}).search,defaults.search);
});

test("unknown and ambiguous sponsorship must not satisfy explicit employer filters",()=>{
  assert.equal(sponsorshipEvidence("We offer visa sponsorship."),"offered");
  assert.equal(sponsorshipEvidence("We do not offer visa sponsorship."),"not-offered");
  assert.equal(sponsorshipEvidence("We may offer visa sponsorship."),undefined);
  assert.equal(sponsorshipEvidence("Visa sponsorship is available. Visa sponsorship is not available."),undefined);
  const job = {requirements:{visaSponsorship:"offered",postalCode:"110001",workAuthorization:["India"],
    salaryPeriod:"annual",mandatorySkills:["Kubernetes"]},salary_min:700000,currency:"INR",profile_km:20};
  const filters = {visaSponsorship:"offered",postalCode:"110001",workAuthorization:"IN",skills:"K8s",salaryMin:600000,preferredRadius:25};
  assert.equal(matchesStrictFilters(job,filters),true);
  assert.equal(matchesStrictFilters({...job,profile_km:null},filters),false);
  assert.equal(matchesStrictFilters({...job,salary_min:null},filters),false);
  assert.equal(matchesStrictFilters(job,{...filters,visaSponsorship:"not-offered"}),false);
});

test("explicit sorting uses relevance, dates, salaries, distance and stable deduplication",()=>{
  const a=make("a",90,3,"2026-12-26",10,700000,"same");
  const b=make("b",80,9,"2026-12-29",25,800000,"same");
  const c=make("c",85,0,"2026-12-30",null,null,"other");
  for (const [sort,expected] of Object.entries({"best-match":["a","c"],relevance:["b","c"],
    newest:["c","b"],"salary-desc":["b","c"],nearest:["a","c"]})) {
    assert.deepEqual(uniqueRankedVacancies(rankVacancies([a,b,c],sort),verificationPriority).map(row=>row.job.id),expected);
  }
  b.job.verification_status = "admin-reviewed";
  assert.deepEqual(uniqueRankedVacancies(rankVacancies([a,b,c],"relevance"),verificationPriority).map(row=>row.job.id),["a","c"]);
  assert.equal(meetsThreshold(19.99),false);
  assert.equal(meetsThreshold(20),true);
  assert.equal(meetsThreshold(80),true);
});

test("saved and recent search filters omit defaults and refuse private coordinates or unsupported controls",()=>{
  assert.deepEqual(normalizeCandidateSearch({city:"Surat",preferredRadius:"25",visaSponsorship:"offered"}),{
    city:"Surat",preferredRadius:25,visaSponsorship:"offered",
  });
  for(const input of [{userLat:21},{profileId:"foreign"},{region:"near-me"},{salaryMin:900,salaryMax:100},{visaSponsorship:"unknown"}]){
    assert.equal(normalizeCandidateSearch(input),null);
  }
});
