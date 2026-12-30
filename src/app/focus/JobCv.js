"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import RoyalLoader from "../components/common/RoyalLoader";
import { getCurrentMember } from "@/lib/memberAuth";
import { readCachedJobFromSession } from "@/lib/sanitizeText";
import { saveApplication } from "@/lib/storage";
import { createResumeId, getResumeCollection, saveResumeCollection } from "@/services/resumeService";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";
import s from "./Focus.module.css";

function importKey(owner,id) { return "cs-cv-import:"+owner+":"+id; }
export function rememberImportedJob(job) {
  sessionStorage.setItem(importKey(getCurrentMember()?.id,job.id),JSON.stringify(job));
}

async function loadJob(owner,id) {
  if(!id || !/^[\w=-]{1,512}$/.test(id)) throw Error("Invalid job. Choose a listing in Job Finder.");
  let job;
  if(id.startsWith("EXT-")) {
    job = JSON.parse(sessionStorage.getItem(importKey(owner,id)) || "null");
  } else {
    const response = await fetch("/api/jobs/"+encodeURIComponent(id),{cache:"no-store",signal:AbortSignal.timeout(25000)});
    if(response.ok) job=(await response.json()).job;
    // Some live feeds expose their listings only in the search response.
    if(!job && !/^[a-f0-9-]{36}$/i.test(id)) job=readCachedJobFromSession(id);
  }
  if(!job || String(job.id)!==id || !job.title || !job.description)
    throw Error("This listing is unavailable. Return to Job Finder or import its full description.");
  const description = [job.description,...[job.requirements,job.responsibilities].flat().filter(x=>x&&!job.description.includes(x))].join("\n");
  return {id,jobId:id,title:job.title,company:job.company||"",description,skills:job.skills||[],
    location:job.location,source:job.sourceName||job.source,sourceUrl:job.sourceUrl,applyUrl:job.applyUrl};
}

export async function generateJobCv(owner,job,report) {
  if(!owner || owner!==getCurrentMember()?.id) throw Error("Sign in again to generate your CV.");
  if(!await confirmDocumentSave(owner,"profile")) throw Error("Sync your Master Profile and retry.");
  const response=await fetch("/api/resume/tailor",{
    method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(180000),
    body:JSON.stringify({...job,owner}),
  });
  if(!response.ok) {
    const result=await response.json().catch(()=>({}));
    throw Error(result.error || result.message || "Could not start generation. Please retry.");
  }
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending="",result;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    const lines=(pending+value).split("\n");
    pending=lines.pop();
    for(const line of lines){
      const event=JSON.parse(line);
      if(event.error)throw Error(event.error);
      if(event.stage)report(event.stage);
      else result=event;
    }
  }
  if(!result?.snapshot || owner!==getCurrentMember()?.id) throw Error("Generation was interrupted. Sign in and retry.");
  report("Preparing your job-specific CV…");
  return {snapshot:result.snapshot,order:result.order,
    generation:{status:"generated",evidence:result.evidence,provider:result.provider,model:result.model,generatedAt:new Date().toISOString()}};
}

const active = new Map();
async function create(owner,id,report) {
  const pendingKey="cs-cv-unsynced:"+owner+":"+id;
  const pending=sessionStorage.getItem(pendingKey);
  if(pending && owner && owner===getCurrentMember()?.id) {
    const collection=getResumeCollection();
    const existing=collection.resumes.find(doc=>doc.id===pending && doc.jobTarget?.jobId===id && doc.generation);
    if(existing){
      report("Saving your generated CV…");
      if(!saveResumeCollection(collection) || !await confirmDocumentSave(owner))
        throw Error("Reconnect and retry saving your generated CV.");
      sessionStorage.removeItem(pendingKey);
      return existing.id;
    }
  }
  const job=await loadJob(owner,id);
  const {snapshot,order,generation}=await generateJobCv(owner,job,report);
  const collection=getResumeCollection();
  const now=new Date().toISOString();
  const doc={id:createResumeId(),kind:"cv",title:[job.title,job.company,"CV"].filter(Boolean).join(" – "),
    jobTarget:job,targetText:job.description,selectedTemplate:"",snapshot,
    customization:{studio:true,order},status:"DRAFT",generation,createdAt:now,updatedAt:now};
  if(!saveResumeCollection({...collection,activeResumeId:doc.id,resumes:[doc,...collection.resumes]}))
    throw Error("Your device could not store the draft. Free some storage and retry.");
  sessionStorage.setItem(pendingKey,doc.id);
  if(!await confirmDocumentSave(owner))throw Error("CV saved locally. Reconnect and retry saving.");
  if(owner!==getCurrentMember()?.id)throw Error("Your session changed. Please sign in.");
  sessionStorage.removeItem(pendingKey);
  saveApplication({jobId:id,jobTitle:job.title,company:job.company,location:job.location,source:job.source,
    resumeId:doc.id,documentType:"CV",status:"Documents prepared"});
  return doc.id;
}

export default function JobCvStart() {
  const id=useSearchParams().get("jobId");
  const router=useRouter();
  const [attempt,retry]=useState(0);
  const [stage,report]=useState("Retrieving selected job requirements…");
  const [error,fail]=useState("");
  const started=useRef(false);
  useEffect(()=>{
    let subscribed=true;
    const owner=getCurrentMember()?.id;
    const key=owner+":"+id;
    if(!active.has(key)) {
      const task=create(owner,id,report).finally(()=>active.delete(key));
      active.set(key,task);
    }
    active.get(key).then(resumeId=>{
      if(subscribed)router.replace("/candidate/resume?"+new URLSearchParams({kind:"cv",jobId:id,id:resumeId}));
    }).catch(e=>{
      if(subscribed){
        started.current=false;
        fail(e.name==="TimeoutError" ? "Generation timed out. Please retry."
          : e instanceof TypeError || e instanceof SyntaxError ? "Could not complete the request. Check your connection and retry." : e.message);
      }
    });
    return ()=>{subscribed=false};
  },[id,attempt,router]);
  return <section className={s.wrap}>
    <h1>Job-specific CV</h1>
    {error ? <><p role="alert">{error}</p><button className={s.primary} onClick={()=>{
      if(started.current)return;
      started.current=true;fail("");report("Retrieving selected job requirements…");retry(n=>n+1);
    }}>Retry</button> <Link href="/candidate/profile">Review Master Profile</Link></> : <RoyalLoader label={stage}/>}
    <p><Link href="/candidate/jobs">Back to Job Finder</Link></p>
  </section>;
}
