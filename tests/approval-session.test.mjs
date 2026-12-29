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
