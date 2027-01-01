import assert from "node:assert/strict";
import {test} from "node:test";
import {assessVacancy,defaults,preferencesSchema} from "../src/lib/jobs/intelligence.mjs";
import {buildCompatibilityReport,resolveCompatibilitySuggestions} from "../src/lib/jobs/compatibility-report.mjs";
import {extractRequirements} from "../src/lib/jobs/verification.mjs";

const now = new Date("2026-12-31T12:00:00Z");
const profile = {
  professionalHeadline:"React Developer",technicalSkills:[{skillName:"React.js"}],
  education:[{degree:"BTech"}],languages:[{language:"French",speaking:"Basic"}],
  workExperience:[{jobTitle:"React Developer",startDate:"2022-01",endDate:"2025-01",responsibilities:["Customer training"]}],
  industryExperience:[{industry:"Retail banking"}], managementLeadership:[{role:"Team mentor"}],
  certifications:[{certificationName:"PMP"}],
};
const prefs = preferencesSchema.parse({locations:["Surat"],country:"India",workplace:"hybrid",salary:600000,employment:["full-time"]});
const job = {id:"fixture",status:"active",source:"ashby",verification_status:"employer",title:"React Developer",
  original_posted_at:"2026-12-30T10:00:00Z",last_verified_at:"2026-12-31T10:00:00Z",city:"Surat",country:"India",
  salary_min:700000,currency:"INR",requirements:{mandatorySkills:["React"],preferredSkills:["Vue","Go"],
    minimumMonths:12,workplace:"hybrid",qualifications:["BTech"],salaryPeriod:"annual",employmentType:"full-time",
    preferredCertifications:["AWS certification"],responsibilities:["Customer training for retail banking customers"]}};
const match = assessVacancy(job,profile,prefs,defaults,now);
const evidence = buildCompatibilityReport(job,profile,match,defaults.weights,
  "Retail banking. Team mentor. Responsibilities include customer training.");

test("evidence distinguishes equivalent, transferable and missing qualifications without score inflation",()=>{
  // v2 100-pt rubric: skills (2+0.5+0)/4 * 40 = 25, exp 25, role 10, edu 10, loc 10, sal 5 => 85
  assert.equal(match.score,85);
  assert.equal(match.visible,true);
  const morePreferred = assessVacancy({...job,requirements:{...job.requirements,preferredSkills:["Vue","Go","Python"]}},profile,prefs,defaults,now);
  assert.equal(morePreferred.score,80);
  assert.equal(morePreferred.visible,true);
  const above = assessVacancy(job,{...profile,technicalSkills:[...profile.technicalSkills,"Vue"]},prefs,defaults,now);
  assert.equal(above.score,90);
  assert.equal(above.visible,true);
  assert.equal(assessVacancy(job,{...profile,professionalHeadline:"Designer",workExperience:[]},
    {...prefs,titles:["React Developer"],transitions:["React Developer"]},defaults,now).checks.role,false);
  assert.equal(evidence.categories[0].percentage,62.5);
  assert.deepEqual(evidence.mandatory[0],{item:"React",evidence:"React.js",section:"technicalSkills"});
  assert.deepEqual(evidence.transfers,[{required:"Vue",documented:"React.js"}]);
  assert.equal(evidence.preferred.find(row=>row.item==="AWS certification").evidence,null);
  assert.deepEqual(evidence.context.map(row=>row.label),["Responsibilities","Industry experience","Management and leadership"]);
  assert.equal(assessVacancy({...job,requirements:{...job.requirements,mandatorySkills:["Vue"]}},profile,prefs,defaults,now).visible,false);
});

test("missing profile evidence, unreviewed requirements and lower proficiency remain eligibility failures",()=>{
  const requirements = {...job.requirements,...extractRequirements({description:"Applicants must be fluent in French."})};
  delete requirements.requiresReview;
  assert.equal(assessVacancy({...job,requirements},profile,prefs,defaults,now).checks.languages,false);
  assert.equal(assessVacancy({...job,requirements},{...profile,languages:[{language:"French",speaking:"Fluent"}]},prefs,defaults,now).checks.languages,true);
  const cefr = {...requirements,languageProficiencies:[{language:"French",level:"C2"}]};
  assert.equal(assessVacancy({...job,requirements:cefr},{...profile,languages:[{language:"French",speaking:"Fluent"}]},prefs,defaults,now).checks.languages,false);
  assert.equal(assessVacancy({...job,requirements:cefr},{...profile,languages:[{language:"French",speaking:"C2"}]},prefs,defaults,now).checks.languages,true);
  assert.equal(assessVacancy({...job,verification_status:"admin-reviewed",requirements:{...job.requirements,requiresReview:true}},profile,prefs,defaults,now).visible,false);
  assert.equal(assessVacancy(job,{...profile,technicalSkills:[]},prefs,defaults,now).visible,false);
});

test("AI suggestions only resolve provided IDs and errors fall back to local rules",async()=>{
  const snapshot = {title:job.title,description:"Develop software",evidence};
  const signal = new AbortController().signal;
  const run = generate=>resolveCompatibilitySuggestions(snapshot,{data:profile},"qa",signal,generate);
  assert.equal((await run(async()=>({provider:"gemini",text:'{"ids":[0]}'}))).method,"ai");
  for (const generate of [async()=>{throw Error("provider unavailable");},
    async()=>({provider:"gemini",text:'{"ids":[99999]}'}),
    async()=>({provider:"gemini",text:'{"ids":[0],"skill":"Invented"}'}),
    async()=>({provider:"rules",text:'{"ids":[]}'}),]) {
    assert.deepEqual(await run(generate),{method:"rules",suggestions:evidence.transfers});
  }
});
