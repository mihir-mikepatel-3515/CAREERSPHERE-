import test from "node:test";
import assert from "node:assert/strict";
import {checkSources,parseProposals,validatedOutput} from "../src/lib/server/ai/validatedOutput.mjs";
import {checkpoint,restoreVersion,publicResumeCopy} from "../src/lib/resumeHistory.mjs";
import {buildResumeDocxBytes} from "../src/lib/exportDocx.mjs";
import {publicIdentity} from "../src/lib/portfolioIdentity.mjs";
import {publicListingUrl} from "../src/lib/jobs/external-links.mjs";
import {nextAction,linkedResume} from "../src/lib/jobs/application-history.mjs";

test("one JSON repair, no provider retry on outage",async()=>{
 let calls=0;
 const generate=async()=>({text:++calls===1?"{}":'{"proposals":[]}'});
 assert.deepEqual((await validatedOutput(generate,{},parseProposals,{remaining:1})).text,[]);
 assert.equal(calls,2);
 await assert.rejects(validatedOutput(async()=>{calls++;throw Error("offline")},{},parseProposals,{remaining:1}));
 assert.equal(calls,3);
});
test("source check deduplicates equivalent rows and flags unverified employers",()=>{
 const row={action:"ADD",path:"workExperience",proposedValue:{company:"Tech",jobTitle:"Developer"}};
 const result=checkSources([row,{...row,proposedValue:{jobTitle:"developer",company:"TECH"}},{...row,proposedValue:{company:"Other"}}],"Developer at Tech");
 assert.deepEqual(result.map(r=>r.action),["ADD","NEEDS_CLARIFICATION"]);
});
test("versions are bounded, restorable and document-specific",()=>{
 let doc={id:"r",snapshot:{n:0}};
 for(let n=1;n<9;n++) doc=checkpoint(doc,{...doc,snapshot:{n}},new Date(n*70000).toISOString());
 assert.equal(doc.history.length,5);
 assert.equal(restoreVersion(doc,doc.history[0]).snapshot.n,7);
 assert.throws(()=>restoreVersion(doc,{snapshot:{}}));
 assert.equal(checkpoint(doc,{id:"new"},new Date().toISOString()).history.length,0);
});
test("Word uses Studio order, visibility and additional sections",()=>{
 const bytes=buildResumeDocxBytes({selectedTemplate:"single-column",profile:{personalInfo:{fullName:"Test"},professionalSummary:"Hidden detail",projects:[{projectName:"Orbit"}],certifications:[{certificateName:"Design credential"}]},customization:{studio:true,order:["certifications","projects"],hidden:["professionalSummary"]}});
 const xml=Buffer.from(bytes).toString();
 assert.ok(xml.includes("Design credential") && xml.indexOf("Design credential")<xml.indexOf("Orbit"));
 assert.ok(!xml.includes("Hidden detail"));
});
test("portfolio metadata does not serialize contacts or private draft settings",()=>{
 const identity=publicIdentity({profile:{personalInfo:{fullName:"Public",email:"private"}},customizations:{phone:"private"}});
 assert.equal(identity.schema.mainEntity.name,"Public");
 assert.ok(!JSON.stringify(identity).includes("private"));
});
test("job links, reminders and associated documents stay scoped",()=>{
 for(const url of ["file:///tmp/file","https://localhost/","https://127.0.0.1","https://a:b@jobs.org"])assert.equal(publicListingUrl(url),"");
 assert.equal(publicListingUrl("https://jobs.org/open"),"https://jobs.org/open");
 const item={resumeId:"r",jobId:"a",status:"Applied",appliedAt:"2020-01-02"};
 assert.equal(linkedResume(item,[{id:"r",jobTarget:{jobId:"b"}}]),undefined);
 assert.equal(nextAction(item,Date.UTC(2020,0,10)),"Consider following up");
 assert.equal(nextAction({...item,status:"Rejected"}),"");
});

test("public resume excludes recovery history, evidence and job targeting",()=>{
  const doc={id:"1",snapshot:{name:"Approved"},history:[{snapshot:"private"}],generation:{evidence:"private"},jobTarget:"private",targetText:"private"};
  assert.deepEqual(publicResumeCopy(doc),{id:"1",snapshot:doc.snapshot});
  assert.equal(doc.history.length,1);
});
