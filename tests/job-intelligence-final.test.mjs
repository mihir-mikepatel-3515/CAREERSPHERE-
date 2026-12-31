import {test} from "node:test";
import assert from "node:assert/strict";
import {looksLikeEnglishTranslation,protectTranslationField} from "../src/lib/jobs/translation-evidence.mjs";
import {translationPreservesEvidence} from "../src/lib/jobs/verification.mjs";
import {annualAmount,assessVacancy,defaults,matchesStrictFilters,preferencesSchema} from "../src/lib/jobs/intelligence.mjs";

test("translation slots preserve every occurrence of a salary, name, date, technical term, ID, URL and Indic number", () => {
  const source = "Bosch accepte 3–5 ans, 50 000 €, 20 %, C++, ISO 9001 et १२ jours. Référence SR-725. Le 12/03/2027. https://example.org/jobs/44.";
  const terms = ["Bosch","C++","ISO 9001","SR-725"];
  const protectedField = protectTranslationField(source,terms);
  const markers = [...protectedField.text.matchAll(/ZXQ[A-Z]{3}QXZ/g)].map(match => match[0]);
  assert.ok(markers.length >= 10);
  const output = protectedField.text.replace("accepte","accepts").replace("jours","days").replace("Référence","Reference");
  const restored = protectedField.restore(output);
  assert.ok(restored.includes("50 000 €") && restored.includes("१२ days"));
  assert.ok(translationPreservesEvidence({title:"Ingénieur",description:source,company:"Bosch"},{title:"Engineer",description:restored}));
  assert.equal(protectedField.restore(output.replace(markers[2],"")),null);
  assert.equal(protectedField.restore(output+markers[0]),null);
  assert.equal(protectedField.restore(output.replace(markers[0],"TEMP").replace(markers[1],markers[0]).replace("TEMP",markers[1])),null);
  assert.equal(protectTranslationField("Text already containing ZXQAAAQXZ"),null);
  const salary = protectTranslationField("પગાર 60000 INR",[],{"પગાર":"salary"});
  assert.equal(salary.restore(salary.text),"salary 60000 INR");
});

test("copied markers cannot make an unrelated non-English response acceptable", () => {
  assert.equal(looksLikeEnglishTranslation("نبحث عن مهندس برمجيات ZXQAAAQXZ"),false);
  assert.equal(looksLikeEnglishTranslation("We are looking for a software developer with ZXQAAAQXZ years of experience."),true);
  assert.equal(translationPreservesEvidence({title:"Job 3",description:"Learn १२ things."},
    {title:"Job १२",description:"Learn 3 things."}),false);
});

test("hourly normalization requires disclosed weekly hours and postal matching stays exact", () => {
  assert.equal(annualAmount(25,"hourly",40),52000);
  assert.equal(annualAmount(25,"hourly"),null);
  assert.equal(matchesStrictFilters({requirements:{postalCode:"395006"}},{postalCode:"395 006"}),true);
  assert.equal(matchesStrictFilters({requirements:{postalCode:"395006"}},{postalCode:"395"}),false);
  assert.equal(preferencesSchema.safeParse({minimumExperienceMonths:36,maximumExperienceMonths:24}).success,false);
});

test("old verified recruitment needs a disclosed future deadline and fresher verification", () => {
  const now = new Date("2026-12-31T00:00:00Z");
  const job = {source:"jobtech",status:"active",verification_status:"government",
    original_posted_at:"2026-11-10T00:00:00Z",last_verified_at:"2026-12-30T00:00:00Z",expires_at:"2027-01-10T00:00:00Z"};
  const check = vacancy => assessVacancy(vacancy,{},preferencesSchema.parse({}),defaults,now).checks.vacancy;
  assert.equal(check(job),true);
  assert.equal(check({...job,expires_at:null}),false);
  assert.equal(check({...job,verification_status:"employer"}),false);
  assert.equal(check({...job,verification_status:"admin-reviewed",requirements:{longRunning:true}}),true);
  assert.equal(check({...job,last_verified_at:"2026-12-20T00:00:00Z"}),false);
});
