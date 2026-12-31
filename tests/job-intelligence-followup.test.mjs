import {rankVacancies} from "../src/lib/jobs/intelligence.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {vacancyLanguage} from "../src/lib/jobs/job-language.mjs";
import {officialVacancyRequest,classifyOfficialVacancy,verifiedPostingEvidence} from "../src/lib/jobs/job-verification.mjs";
import {translationPreservesEvidence} from "../src/lib/jobs/verification.mjs";

test("provider tags and distinctive recruitment language identify the requested languages", () => {
  assert.equal(vacancyLanguage("pt_BR","text"),"pt");
  assert.equal(vacancyLanguage("bad tag!","Wir suchen für unseren Standort Ihre Unterstützung und freuen uns auf Sie."),"de");
  const samples = {
    fr:"Nous recherchons une personne pour notre poste avec vous dans notre équipe.",
    es:"Buscamos talento para nuestro puesto. Ofrecemos una carrera con los mejores.",
    it:"Come parte della nostra squadra, siamo alla ricerca di una persona per un nuovo lavoro.",
    nl:"Wij zoeken een medewerker voor onze afdeling, met jouw kennis naar deze rol.",
    pl:"Oferujemy pracę w naszej firmie. Wymagania dla kandydata oraz doświadczenie w zespole.",
    pt:"A nossa vaga oferece uma oportunidade com experiência para você, conheça nossos times.",
    sv:"Vi söker dig till våra team. Du arbetar inom området och är redo att utvecklas.",
    hi:"हम अपनी टीम में सॉफ्टवेयर इंजीनियर को नियुक्त करना चाहते हैं।",
    gu:"અમે અમારી ટીમમાં એક સોફ્ટવેર ઇજનેરની ભરતી કરવા માંગીએ છીએ.",
    en:"We will work with you and your team. This is our first role.",
  };
  for (const [lang,text] of Object.entries(samples)) assert.equal(vacancyLanguage(null,text),lang);
  assert.equal(vacancyLanguage(null,"OK"),null);
});

test("official Greenhouse employer URL preserves the job selector and publication evidence", () => {
  const job = {source:"greenhouse",external_id:"stripe:1234",source_url:"https://stripe.com/jobs/search?gh_jid=1234"};
  const payload = {id:1234,title:"Engineer",absolute_url:job.source_url,
    first_published:"2026-09-18T13:27:51-04:00",application_deadline:"2026-10-18T13:27:51-04:00"};
  assert.equal(officialVacancyRequest(job),"https://boards-api.greenhouse.io/v1/boards/stripe/jobs/1234");
  assert.equal(classifyOfficialVacancy(job,200,payload),"open");
  assert.equal(classifyOfficialVacancy(job,200,{...payload,applyUrl:"https://stripe.com/jobs/search?gh_jid=5678"}),"conflicting");
  assert.equal(classifyOfficialVacancy(job,302,null),"conflicting");
  const evidence = verifiedPostingEvidence(job,payload,new Date("2026-10-01"));
  assert.equal(evidence.publication,"2026-09-18T17:27:51.000Z");
  assert.equal(evidence.deadline,"2026-10-18T17:27:51.000Z");
  assert.equal(verifiedPostingEvidence(job,{...payload,first_published:null,createdAt:1792604051949}).publication,null);
});

test("official Ashby disappearance and SmartRecruiters withdrawal use explicit source evidence", () => {
  const id = "d3bc1ced-3ce4-4086-a050-555055dbb1ff";
  const ashby = {source:"ashby",external_id:"linear:"+id,source_url:"https://jobs.ashbyhq.com/linear/"+id};
  assert.equal(officialVacancyRequest(ashby),"https://api.ashbyhq.com/posting-api/job-board/linear");
  assert.equal(classifyOfficialVacancy(ashby,200,{jobs:[]}),"unavailable");
  assert.equal(classifyOfficialVacancy(ashby,404,null),"unavailable");
  assert.equal(classifyOfficialVacancy(ashby,200,{jobs:[{id,isListed:false}]}),"closed");
  const smart = {source:"smartrecruiters",external_id:"BoschGroup:1234",source_url:"https://jobs.smartrecruiters.com/BoschGroup/1234-engineer"};
  assert.equal(officialVacancyRequest(smart),"https://api.smartrecruiters.com/v1/companies/BoschGroup/postings/1234");
  assert.equal(classifyOfficialVacancy(smart,200,{id:"1234",status:"withdrawn"}),"closed");
});

test("translation requires the named employer and unchanged salary and URL evidence", () => {
  const original = {company:"Acme GmbH",title:"Entwickler",description:"Acme GmbH bietet €50.000. https://example.org/apply"};
  assert.ok(translationPreservesEvidence(original,{title:"Developer",description:"Acme GmbH offers €50.000. https://example.org/apply"}));
  assert.equal(translationPreservesEvidence(original,{title:"Developer",description:"ACME offers €50.000. https://example.org/apply"}),false);
});

test("explicit sort options order eligible vacancies without changing compatibility", () => {
  const items = [
    {job:{id:"a",currency:"INR",km:8,verification_status:"employer",original_posted_at:"2026-12-01",last_verified_at:"2026-12-05",expires_at:"2026-12-12"},match:{score:100,salary:500000}},
    {job:{id:"b",currency:"INR",km:2,verification_status:"employer",original_posted_at:"2026-12-02",last_verified_at:"2026-12-03",expires_at:"2026-12-10"},match:{score:85,salary:900000}},
  ];
  for (const [mode,expected] of Object.entries({
    "best-match":"a",newest:"b",nearest:"b",deadline:"b",verified:"a","salary-desc":"b","salary-asc":"a",salary:"b",
  })) assert.equal(rankVacancies([...items],mode)[0].job.id,expected);
});
