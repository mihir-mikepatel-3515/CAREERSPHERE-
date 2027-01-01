import assert from "node:assert/strict";
import { test } from "node:test";
import { assessVacancy, annualAmount, defaults, matchesStrictFilters, meetsThreshold, parseJobQuery, preferencesSchema, rankVacancies, relevantMonths, settingsSchema } from "../src/lib/jobs/intelligence.mjs";
import { canonicalRecruitmentUrl, ingestionEvidence, translationPreservesEvidence } from "../src/lib/jobs/verification.mjs";

const now = new Date("2026-12-31T12:00Z");
const job = {
  id:"one", status:"active", source:"ashby", verification_status:"employer",
  last_verified_at:"2026-12-31T10:00Z", original_posted_at:"2026-12-29T00:00Z",
  title:"React Developer", country:"India", city:"Surat", currency:"INR", salary_min:50000, salary_max:60000,
  requirements:{ mandatorySkills:["React.js"], minimumMonths:24, maximumMonths:48, workplace:"hybrid",
    salaryPeriod:"monthly", employmentType:"full-time", qualifications:["BTech"] },
};
const profile = {
  professionalHeadline:"React Developer", technicalSkills:["React"], education:[{degree:"BTech"}],
  workExperience:[
    {jobTitle:"React Developer",startDate:"2023-01",endDate:"2024-12"},
    {jobTitle:"React Developer",startDate:"2024-01",endDate:"2025-12"},
    {jobTitle:"React Intern",startDate:"2019-01",endDate:"2022-12"},
  ],
};
const prefs = preferencesSchema.parse({locations:["Surat"],country:"India",workplace:"hybrid",salary:600000,employment:["full-time"]});
const evaluate = (vacancy = job, data = profile, preferences = prefs) => assessVacancy(vacancy,data,preferences,defaults,now);

test("experience intervals merge, internships do not count, and mandatory minima block otherwise good matches", () => {
  assert.equal(relevantMonths(profile.workExperience,"React Developer",now),36);
  assert.equal(evaluate().score,100);
  assert.equal(evaluate().visible,true);
  assert.equal(evaluate({...job,requirements:{...job.requirements,minimumMonths:120,maximumMonths:undefined}}).visible,false);
  assert.equal(evaluate({...job,requirements:{...job.requirements,minimumMonths:60,maximumMonths:undefined}}).checks.experience,false);
});

test("expired, closed, pending and undated vacancies cannot be recommended", () => {
  for (const patch of [{expires_at:"2026-12-30Z"},{closed_at:now.toISOString()},{verification_status:"pending"},
    {original_posted_at:null},{original_posted_at:"2026-10-01Z"}]) assert.equal(evaluate({...job,...patch}).visible,false);
});

test("wrong role, missing credentials, incompatible work mode and regional restrictions fail eligibility", () => {
  assert.equal(evaluate({...job,title:"Medical Officer"}).checks.role,false);
  assert.equal(evaluate({...job,requirements:{...job.requirements,certifications:["CA"]}}).checks.qualifications,false);
  assert.equal(evaluate(job,profile,{...prefs,workplace:"remote"}).checks.workplace,false);
  assert.equal(evaluate({...job,requirements:{...job.requirements,workplace:"remote",remoteCountries:["USA"]}},profile,
    {...prefs,workplace:"remote"}).checks.geography,false);
  assert.equal(evaluate({...job,city:"Ahmedabad"}).checks.geography,false);
});

test("threshold uses the unrounded score, with evidence coverage, weights and stable ranking", () => {
  assert.equal(meetsThreshold(19.99),false);
  assert.equal(meetsThreshold(20),true);
  assert.equal(meetsThreshold(80),true);
  assert.equal(evaluate({...job,requirements:{}}).visible,false);
  assert.equal(settingsSchema.safeParse({...defaults,weights:{...defaults.weights,skills:41}}).success,false);
  const winners = rankVacancies([{job,match:{score:85}},{job:{...job,id:"two"},match:{score:95}}],"best-match");
  assert.deepEqual(winners.map(item => item.match.score),[95,85]);
});

test("natural-language parsing is explicit and salary checks require a supported period and currency", () => {
  const filters = parseJobQuery("React Developer in Surat, 1–3 years experience, ₹4–7 LPA, hybrid, full-time, posted within seven days");
  assert.deepEqual(filters,{title:"React Developer",city:"surat",experienceMin:12,experienceMax:36,salaryMin:400000,
    salaryMax:700000,currency:"INR",workMode:"hybrid",jobType:"full-time",days:7});
  assert.equal(matchesStrictFilters(job,{currency:"INR",salaryMin:600000}),true);
  assert.equal(matchesStrictFilters({...job,salary_min:null,salary_max:null},{salaryMin:300000}),false);
  assert.equal(annualAmount(30,"hourly"),null);
});

test("verified ingestion preserves missing original dates and canonical identities distinguish requisitions", () => {
  const source = { source:"lever",externalId:"employer:1",sourceUrl:"https://jobs.lever.co/employer/a?utm_source=test",
    title:"Developer",description:"Minimum 5 years experience. CA qualification required.", location:"India",postedAt:now };
  assert.equal(ingestionEvidence(source,now).original_posted_at,null);
  assert.equal(ingestionEvidence(source,now).requirements.minimumMonths,60);
  assert.equal(ingestionEvidence(source,now).verification_status,"employer");
  assert.equal(ingestionEvidence({...source,sourceUrl:"https://jobs.lever.co/"},now).verification_status,"suspicious");
  assert.equal(canonicalRecruitmentUrl(source.sourceUrl),"https://jobs.lever.co/employer/a");
  assert.notEqual(canonicalRecruitmentUrl(source.sourceUrl),canonicalRecruitmentUrl("https://jobs.lever.co/employer/b"));
});

test("translated text cannot add or drop numbers or application URLs", () => {
  const original = {title:"Utvecklare",description:"3 år. https://example.com/jobs/12"};
  assert.equal(translationPreservesEvidence(original,{title:"Developer",description:"3 years. https://example.com/jobs/12"}),true);
  assert.equal(translationPreservesEvidence(original,{title:"Developer",description:"5 years. https://example.com/jobs/12"}),false);
  assert.equal(translationPreservesEvidence(original,{title:"Developer",description:"3 years. https://example.com/jobs/24"}),false);
});

test("Europe, EU and country restrictions stay distinct, with no inferred remote eligibility", () => {
  const remote = {...job,remote:true,requirements:{...job.requirements,workplace:"remote",remoteCountries:["Europe"]}};
  const uk = {...prefs,country:"GB",workplace:"remote"};
  const germany = {...uk,country:"DE"};
  assert.equal(evaluate(remote,profile,germany).checks.geography,true);
  assert.equal(evaluate(remote,profile,uk).checks.geography,true);
  assert.equal(evaluate({...remote,requirements:{...remote.requirements,remoteCountries:["EU"]}},profile,uk).checks.geography,false);
  assert.equal(evaluate(remote,profile,{...uk,country:"IN"}).checks.geography,false);
  assert.equal(evaluate({...remote,requirements:{...remote.requirements,remoteCountries:[]}},profile,uk).checks.geography,false);
});
