"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useState } from "react";

export default function PortfolioProjects({value, update}) {
  const [username,setUsername]=useState("");
  const [repos,setRepos]=useState([]);
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(false);
  const [page,setPage]=useState(0);
  const items=value.selectedProjects||[];
  const edit=(id,patch)=>update("selectedProjects",items.map(item=>item.id===id?{...item,...patch}:item));

  async function search(next=1){
    if(loading)return;
    const user=username.trim();
    if(!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(user))return setMessage("Enter a valid GitHub username.");
    setLoading(true);setMessage("");setRepos([]);
    try{
      const res=await fetch("https://api.github.com/users/"+user+"/repos?sort=updated&per_page=20&page="+next,
        {credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
      if(res.status===403||res.status===429)return setMessage("GitHub request limit reached. Try again later.");
      if(res.status===404)return setMessage("No GitHub user found.");
      if(!res.ok)throw Error();
      const data=await res.json();
      const results=data.filter(row=>row.private===false).map(row=>({
        id:"repo-"+row.id, projectName:row.name, description:row.description||"",
        sourceUrl:row.html_url, technologies:[row.language,...(row.topics||[])].filter(Boolean).join(", "),
        stars:row.stargazers_count,
      }));
      setRepos(results);setPage(next);
      if(!results.length)setMessage("No public repositories on this page.");
    }catch{setMessage("Could not reach GitHub. Retry or add a project manually.");}
    finally{setLoading(false);}
  }
  return <div className="cs-studio-section-toggles">
    <label className="cs-studio-field">GitHub username
      <input value={username} disabled={loading} onChange={e=>{setUsername(e.target.value);setRepos([]);setPage(0);setMessage("");}}/>
    </label>
    <button className="resume-view-button" type="button" disabled={loading} onClick={()=>search()}>{loading?"Loading…":"Find public repositories"}</button>
    {message&&<small role="status">{message}</small>}
    {repos.map(repo=>{
      const selected=items.some(item=>item.id===repo.id);
      return <label key={repo.id}><input type="checkbox" checked={selected} onChange={()=>update("selectedProjects",selected?items.filter(item=>item.id!==repo.id):[...items,repo])}/> {repo.projectName}</label>;
    })}
    {page>1&&<button type="button" disabled={loading} onClick={()=>search(page-1)}>Previous repositories</button>}
    {repos.length===20&&<button type="button" onClick={()=>search(page+1)}>More repositories</button>}
    {items.map(item=><details key={item.id}>
      <summary>{item.projectName||"New project"}</summary>
      {Object.entries({projectName:"Title",description:"Description",technologies:"Technologies",role:"Your role",projectUrl:"Demo URL",sourceUrl:"Source URL",highlights:"Highlights",caseStudy:"Case study"}).map(([key,label])=>
        <label key={key} className="cs-studio-field">{label}
          {["projectUrl","sourceUrl"].includes(key) ? (
            <textarea rows={1} value={item[key]||""} onChange={e=>edit(item.id,{[key]:e.target.value})}/>
          ) : (
            <VoiceInput multiline={["caseStudy","description","highlights"].includes(key)} ariaLabel={`Voice Input for ${label}`}>
              <textarea rows={["caseStudy","description","highlights"].includes(key)?3:1} value={item[key]||""} onChange={e=>edit(item.id,{[key]:e.target.value})}/>
            </VoiceInput>
          )}
        </label>)}
      <button type="button" onClick={()=>update("selectedProjects",items.filter(row=>row.id!==item.id))}>Remove from portfolio</button>
    </details>)}
    <button type="button" className="resume-view-button" onClick={()=>update("selectedProjects",[...items,{id:crypto.randomUUID()}])}>Add project</button>
  </div>;
}
