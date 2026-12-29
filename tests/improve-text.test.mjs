import test from "node:test";
import assert from "node:assert/strict";
import { quantities, improvePassage } from "../src/lib/server/ai/improveText.mjs";

const source="In April 2022 I joined BrightWave Media. I managed five people and spent ₹45 lakh. Traffic grew by 120%. My salary target is ₹15–18 lakh.";
const rewrite="I joined BrightWave Media in April 2022. With a budget of ₹45,00,000, I managed a team of 5. Traffic increased by 120 percent. I seek ₹15,00,000 to ₹18,00,000.";
test("paraphrase accepts equivalent amounts, counts, dates and percentages",async()=>{
  assert.deepEqual(quantities(source),quantities(rewrite));
  assert.equal((await improvePassage(source,async()=>({text:rewrite}))).text,rewrite);
});
test("no silent fallback or extra attempts for unchanged or invalid output",async()=>{
  for(const text of [source,source.toUpperCase(),rewrite.replace("120 percent","120"),rewrite.replace("2022","2023"),rewrite.replace("45,00,000","45,000"),rewrite.replace("5.","6."),rewrite.replace("BrightWave","Another"),rewrite+" I earned an MBA.",rewrite+" I hired five people."]){
    let calls=0;
    const result=await improvePassage(source,async()=>{calls++;return {text}});
    assert.equal(calls,2);
    assert.ok(result.error);
    assert.equal(result.text,undefined);
  }
});
test("retry returns the provider's second rewrite",async()=>{
  const attempts=[];
  const result=await improvePassage(source,async retry=>{
    attempts.push(retry);
    return {provider:"gemini",text:retry?rewrite:source};
  });
  assert.deepEqual(attempts,[0,1]);
  assert.equal(result.text,rewrite);
});
test("a rules fallback must never replace a career paragraph with an instruction",async()=>{
  const result=await improvePassage("I manage a team.",async()=>({provider:"rules",text:"Add your current role and one example of your work."}));
  assert.ok(result.error);
  assert.equal(result.text,undefined);
});
