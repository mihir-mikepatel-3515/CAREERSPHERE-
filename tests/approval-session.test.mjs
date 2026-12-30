import test from "node:test";
import assert from "node:assert/strict";
import {normalizeProposal} from "../src/lib/approvalFields.mjs";
import {groupSession, canContinue} from "../src/lib/approvalSession.mjs";
import {extractFacts} from "../src/lib/server/ai/profileFacts.mjs";

test("personal aliases retain canonical destinations across edits",()=>{
  for(const [fieldLabel, path] of Object.entries({
    "State / Province":"personalInfo.state", province:"personalInfo.state",
    city:"personalInfo.city",country:"personalInfo.country",address:"personalInfo.address",
    "Postal Code":"personalInfo.postalCode",Name:"personalInfo.fullName",Email:"personalInfo.email",
    Phone:"personalInfo.mobile",LinkedIn:"socialLinks.linkedin",GitHub:"socialLinks.github",
    Website:"socialLinks.website",Headline:"professionalHeadline",Summary:"professionalSummary"
  })){
    const item=normalizeProposal({section:"Personal Information",fieldLabel});
    assert.equal(item.path,path);
    assert.equal(normalizeProposal({...item,fieldLabel:"City",proposedValue:"edited"}).path,path);
  }
  assert.equal(normalizeProposal({path:"education",field:"name"}).path,"education");
  const {proposals}=extractFacts("State / Province: Gujarat\nLinkedIn: https://linkedin.com/in/example");
  assert.deepEqual(proposals.map(row=>row.path),["personalInfo.state","socialLinks.linkedin"]);
});

test("partial approval keeps every row and counts each once",()=>{
  const rows=Array.from({length:47},(_,i)=>({_uiKey:String(i),selected:true,saved:i<35}));
  const result=groupSession(rows,()=>true);
  assert.deepEqual(Object.values(result).map(list=>list.length),[35,0,12,0,0,0]);
  rows[35].selected=false;
  rows[36].saveError="offline";
  rows[37].valid=true;
  rows[38].rejected=true;
  assert.deepEqual(Object.values(groupSession(rows,row=>!row.valid)).map(list=>list.length),[35,1,8,1,1,1]);
});

test("builder requires verified progress of at least 50 percent",()=>{
  for(const percentage of [undefined,NaN,0,49,50,51,100])
    assert.equal(canContinue({percentage}),percentage>=50);
});

test("both document types retain approved contact fields",async()=>{
  const {documentProfile}=await import("../src/app/focus/document.mjs");
  const personalInfo={state:"Gujarat",address:"Test Road",postalCode:"380001"};
  for(const cv of [false,true])
    assert.deepEqual(documentProfile({personalInfo},cv).personalInfo,personalInfo);
});

import { normalizeEducation, educationIssue, identityChange } from "../src/lib/approvalSession.mjs";
import { retrySeconds } from "../src/lib/aiRetry.mjs";
import { fetchProviderJson } from "../src/lib/server/ai/providerUtils.js";

test("education preserves precision, normalizes aliases and revalidates dates",()=>{
  const row = normalizeEducation({path:"education",action:"NEEDS_CLARIFICATION",proposedValue:{
    degreeName:"MBA",institutionName:"College",duration:"2018–2021"
  }});
  assert.equal(row.action,"ADD");
  assert.deepEqual(row.proposedValue,{degree:"MBA",institution:"College",startDate:"2018",endDate:"2021"});
  const check = patch=>educationIssue({...row.proposedValue,...patch});
  assert.equal(check({startDate:"08/2021"}),"");
  assert.equal(check({startDate:"2020-02-29",endDate:"Present"}),"");
  assert.match(check({endDate:"2021-02-29"}),/Invalid end/);
  assert.match(check({institution:" "}),/institution/);
  assert.match(check({startDate:"2022"}),/earlier/);
  assert.equal(normalizeEducation({...row,action:"NEEDS_CLARIFICATION",question:"Please confirm the exact name or title from your source before saving."}).action,"NEEDS_CLARIFICATION");
});

test("identity corrections require explicit resolution, never bulk retry",()=>{
  const row={path:"personalInfo.email",selected:true,oldValue:"a@work.test",proposedValue:"b@work.test",saveError:"conflict"};
  assert.ok(identityChange(row));
  assert.equal(groupSession([row],()=>false).Failed.length,0);
  assert.equal(identityChange({...row,rejected:true}),false);
});

test("provider throttling, hard quota and credentials have distinct outcomes",async t=>{
  assert.equal(retrySeconds("Thu, 01 Jan 1970 00:00:12 GMT",1000),11);
  for(const [status,message,code] of [[429,"busy","rate_limit"],[429,"insufficient_quota","billing"],[401,"invalid","authentication"]]){
    const response = Response.json({error:{message}},{status,headers:{"Retry-After":"12"}});
    t.mock.method(globalThis,"fetch",async()=>response);
    await assert.rejects(fetchProviderJson("QA","https://example.invalid",{}),e=>e.code===code&&e.retryAfter===12);
    t.mock.restoreAll();
  }
});
