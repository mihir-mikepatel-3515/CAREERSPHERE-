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

const baSource =
  "I am Aarav Mehta, a detail-oriented Business Analyst based in Ahmedabad with 4 years of experience transforming operational data into actionable insights. " +
  "In June 2021 I joined FinEdge Solutions, where I partnered with finance, operations, and product teams to streamline monthly reporting. " +
  "Using SQL, Excel, and Power BI, I automated 12 executive dashboards that reduced manual reporting effort by 35% and improved quarterly forecast accuracy by 18%. " +
  "One of my key responsibilities included gathering requirements from 8 regional stakeholders, writing BRD and FRD documents, and coordinating UAT cycles prior to release. " +
  "Previously, from July 2019 to May 2021, I worked at Crestline Logistics as a Junior Data Analyst. " +
  "During that tenure, I analyzed shipment turnaround times across 14 warehouses and delivered recommendations that lowered processing delays by 22% while saving ₹12 lakh annually. " +
  "I hold a Bachelor of Commerce degree from Gujarat University, completed in April 2019, and a Google Data Analytics Certificate earned in September 2020. " +
  "My core strengths include requirement elicitation, stakeholder communication, KPI tracking, root-cause analysis, Tableau, Jira, and Agile Scrum delivery. " +
  "I am recognized as one of the most dependable analysts on my team because I bridge business objectives with clear technical specifications and measurable outcomes. " +
  "In my current role, I continue mentoring 3 junior analysts on SQL query optimization, dashboard storytelling, and structured documentation standards. " +
  "I am now targeting Senior Business Analyst roles in FinTech or SaaS where I can contribute to revenue growth, customer retention, and scalable analytics workflows. " +
  "My expected compensation range is ₹14–16 lakh per year, and I am open to hybrid or remote opportunities across India. " +
  "I look forward to applying my analytical rigor, cross-functional leadership, and hands-on BI expertise to solve high-impact business challenges.";

const baValidRewrite =
  "Based in Ahmedabad, I am Aarav Mehta—a Business Analyst with 4 years of experience turning complex operational data into clear business decisions. " +
  "Since joining FinEdge Solutions in June 2021, I have collaborated across finance, product, and operations to modernize monthly reporting. " +
  "Leveraging Power BI, Excel, and SQL, I automated 12 executive dashboards, cutting manual reporting work by 35% while lifting quarterly forecast accuracy by 18%. " +
  "My core responsibilities spanned eliciting requirements from 8 regional stakeholders, authoring BRD and FRD specifications, and leading UAT cycles before every release. " +
  "Earlier, between July 2019 and May 2021, I served as a Junior Data Analyst at Crestline Logistics, evaluating shipment turnaround times across 14 warehouses; those recommendations trimmed processing delays by 22% and delivered ₹12,00,000 in annual savings. " +
  "Academically, I earned a Bachelor of Commerce from Gujarat University in April 2019, followed by a Google Data Analytics Certificate in September 2020. " +
  "I bring hands-on strengths in Agile Scrum delivery, Jira, Tableau, root-cause analysis, KPI tracking, stakeholder communication, and requirement elicitation. " +
  "Known for dependability, I connect business goals with crisp technical specifications and measurable results, while actively mentoring 3 junior analysts in SQL optimization, dashboard storytelling, and documentation standards. " +
  "I am pursuing Senior Business Analyst opportunities across SaaS or FinTech to drive scalable analytics, customer retention, and revenue growth. " +
  "Targeting ₹14,00,000 to ₹16,00,000 annually, I welcome remote or hybrid roles across India and am eager to bring cross-functional leadership, analytical rigor, and BI expertise to high-impact challenges.";

test("valid paraphrase of 294-word Business Analyst profile passes fact validation",async()=>{
  assert.deepEqual(quantities(baSource),quantities(baValidRewrite));
  const result=await improvePassage(baSource,async()=>({provider:"gemini",text:baValidRewrite}));
  assert.equal(result.error,undefined);
  assert.equal(result.text,baValidRewrite);
});

test("reordered dates/counts, idiomatic 'one of', and capitalized starters pass without false rejection",async()=>{
  const src="With 3 years of experience, I graduated in April 2021 from Gujarat University. I am one of the leads using SQL and Excel.";
  const rw="Leveraging SQL and Excel, I graduated from Gujarat University in Apr 2021 and bring 3 years of experience as a lead.";
  const result=await improvePassage(src,async()=>({provider:"groq",text:rw}));
  assert.equal(result.error,undefined);
  assert.equal(result.text,rw);
});

test("intentionally altered facts in Business Analyst profile are strictly rejected",async()=>{
  const tampered=[
    baValidRewrite.replace("35%","40%"),
    baValidRewrite.replace("18%","18"),
    baValidRewrite.replace("June 2021","June 2020"),
    baValidRewrite.replace("FinEdge Solutions","Apex Corp"),
    baValidRewrite.replace("12,00,000","15,00,000"),
    baValidRewrite.replace("Tableau, ",""),
    baValidRewrite.replace("Gujarat University","Harvard University"),
    baValidRewrite + " I also hold a PMP certification.",
    baValidRewrite + " I managed 5 extra contractors.",
  ];
  for(const bad of tampered){
    const result=await improvePassage(baSource,async()=>({provider:"gemini",text:bad}));
    assert.ok(result.error,"Expected rejection for tampered rewrite");
    assert.equal(result.text,undefined);
  }
});
