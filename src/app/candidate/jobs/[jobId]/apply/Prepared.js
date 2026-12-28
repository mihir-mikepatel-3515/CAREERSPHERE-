"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import DownloadPdf from "@/app/focus/DownloadPdf";
import {getProfileData} from "@/lib/profileManager";
import {listResumes} from "@/services/resumeService";
import {listCoverLetters} from "@/services/coverLetterService";
import {getSafeHttpUrl} from "@/lib/jobs/external-links.mjs";
import styles from "./Prepared.module.css";

export default function Prepared({job,id}){
  const [draft,setDraft]=useState(null);
  const [message,setMessage]=useState("");
  const path="/api/jobs/applications/"+encodeURIComponent(id);
  useEffect(()=>{
    if(!job)return;
    const controller=new AbortController();
    fetch(path,{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(({application:a})=>{
      if(a?.jobId!==job.id)throw Error();
      const info=getProfileData()?.personalInfo||{};
      setDraft({application:a,resume:listResumes().find(r=>r.id===a.resumeId),
        letter:listCoverLetters().find(l=>l.id===a.coverLetterId),
        fields:{Name:info.fullName,Email:info.email,Phone:info.mobile||info.phone,Location:info.location,Portfolio:a.portfolioUrl}});
    }).catch(()=>{if(!controller.signal.aborted)setMessage("This application is unavailable. Check your account or choose your documents again.");});
    return ()=>controller.abort();
  },[path,job]);
  const href=getSafeHttpUrl(job?.recruitment?.apply)||getSafeHttpUrl(job?.sourceUrl);
  async function copy(label,value){
    try{await navigator.clipboard.writeText(value);setMessage(label+" copied.");}
    catch{setMessage("Select the text to copy it manually.");}
  }
  async function opened(){
    try{
      const response=await fetch(path,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({preparationStage:"Application Opened"})});
      if(!response.ok)throw Error();
      setMessage("Complete submission on the official site, then confirm in Applications.");
    }catch{setMessage("Could not update the application tracker.");}
  }
  return <section className={styles.page}>
    <Link href="/candidate/jobs">← Job Finder</Link>
    {!job?<h2>This listing is no longer available.</h2>:<>
      <h1>{job.title}</h1>
      <p>{job.company} · {job.location}</p>
      {draft?<div className={styles.panel}>
        <h2>Review your application</h2>
        <p>Your details and documents are ready here. The official site requires you to fill its form and attach files yourself. Nothing has been submitted.</p>
        {Object.entries(draft.fields).map(([label,value])=>typeof value==="string" && value.trim() &&
          <div className={styles.row} key={label}><span><strong>{label}</strong> · {value}</span><button onClick={()=>copy(label,value)}>Copy {label.toLowerCase()}</button></div>)}
        {draft.application.resumeFile && <a href={path+"/resume"}>Download uploaded resume</a>}
        {[[draft.resume,draft.application.resumeId,"Resume"],[draft.letter,draft.application.coverLetterId,"Cover letter"]].map(([doc,key,label])=>key &&
          <div className={styles.row} key={label}>
            <strong>{label} · {doc?.title||"Unavailable — choose another document"}</strong>
            {doc && <DownloadPdf doc={doc} type={label==="Resume"?doc.kind||"resume":"cover-letter"} candidateName={draft.fields.Name} label={"Download "+label.toLowerCase()}/>}
          </div>)}
        <Link href={"/candidate/jobs?apply=1&selected="+encodeURIComponent(job.id)}>Change documents</Link>
        {href && <a className={styles.launch} href={href} target="_blank" rel="noopener noreferrer" onClick={opened}>Continue to {job.sourceName||job.company} ↗</a>}
      </div>:!message && <p>Loading your application…</p>}
    </>}
    <p role="status">{message}</p>
  </section>;
}
