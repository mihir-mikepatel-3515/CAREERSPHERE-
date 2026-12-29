"use client";
import {useState} from "react";
import RoyalLoader from "../common/RoyalLoader";

export default function TextPolish({value="",apply,disabled,selection={},context="professional summary"}){
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [undo,setUndo]=useState(null);
  async function improve(){
    if(busy||disabled)return;
    setBusy(true);setError("");setDraft(null);
    try{
      const r=await fetch("/api/resume/assist",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...selection,action:"Improve Text",summary:value,context}),signal:AbortSignal.timeout(50000)});
      const data=await r.json();
      if(!r.ok||!data.suggestion)throw Error(data.error||"No suggestion available. Retry.");
      if(data.suggestion.trim()===value.trim())throw Error("No wording change was suggested. Add context or retry.");
      setDraft({original:value,text:data.suggestion,source:data.provider==="rules"?"Templates & Rules":data.provider});
    }catch(e){setError(e.name==="TimeoutError"?"Writing timed out. Retry.":e.message);}
    finally{setBusy(false);}
  }
  return <div className="cs-text-polish">
    <button type="button" disabled={busy||disabled||!value.trim()||value.length>2500} onClick={improve}>
      {busy?<RoyalLoader variant="inline" label="Polishing your text…"/>:draft||error?"Retry":"Improve with AI"}
    </button>
    {value.length>2500&&<small>Choose a passage under 2,501 characters.</small>}
    {error&&<small role="alert">{error}</small>}
    {draft&&<div role="region" aria-label="Compare wording">
      <strong>Original</strong><p>{draft.original}</p>
      <strong>Suggested by {draft.source}</strong><p>{draft.text}</p>
      {value!==draft.original?<small>Your text changed. Retry to use your latest edits.</small>:<button type="button" disabled={disabled} onClick={()=>{setUndo(draft);apply(draft.text);setDraft(null);}}>Apply Improved Text</button>}
      <button type="button" onClick={()=>setDraft(null)}>Keep Original</button>
    </div>}
    {undo&&undo.text===value&&<button type="button" disabled={disabled} onClick={()=>{apply(undo.original);setUndo(null);}}>Undo</button>}
  </div>;
}
