"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";
import RoyalLoader from "../components/common/RoyalLoader";
import {useState} from "react";
import {extras,inspect,sections,styleFor} from "./studio.mjs";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import AIProviderSelector from "../components/ai/AIProviderSelector";
import s from "./Focus.module.css";

export function Writer({value="",apply,task="Improve wording",profile}){
 const [original,setOriginal]=useState("");
 const [draft,set]=useState(null),[busy,wait]=useState(false),[error,status]=useState(""),[undo,remember]=useState(null);
 const [provider,select]=useState({}),[action,pick]=useState(task);
 async function generate(){
   if(busy)return;
   wait(true);status("");setOriginal(value);set(null);
   try{
    const response=await fetch("/api/resume/assist",{method:"POST",signal:AbortSignal.timeout(45000),headers:{"Content-Type":"application/json"},body:JSON.stringify({
     ...provider,action,summary:value,headline:profile.professionalHeadline,skills:profile.technicalSkills.map(x=>x.skillName),
     experience:profile.workExperience.map(x=>({title:x.jobTitle,company:x.company,details:x.responsibilities}))
    })});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    set(data.suggestion);status("Verify every claim before accepting.");
   }catch(e){status(e.message)}finally{wait(false)}
 }
 return <details className={s.wide}><summary>AI Improve</summary>
 <AIProviderSelector onChange={select} disabled={busy} freeTierOnly/>
 <select aria-label="Writing task" value={action} onChange={e=>pick(e.target.value)}>{[...new Set([task,"Improve wording","Correct spelling and grammar","Make concise","Write bullet points","Use action verbs"])].map(t=><option key={t}>{t}</option>)}</select>
 <button disabled={busy} onClick={generate}>{busy?<RoyalLoader variant="inline" label="Polishing your text…"/>:draft||error?"Retry":"Improve with AI"}</button>
 <small role="status">{error}</small>
 {draft!==null&&<><p>Original · {original||"Blank"}</p><label>Suggestion<textarea value={draft} onChange={e=>set(e.target.value)}/></label>
 {original!==value&&<small>Your text changed. Retry with the new version.</small>}<button disabled={!draft.trim()||original!==value} onClick={()=>{remember({value,accepted:draft});apply(draft);set(null)}}>Apply Improved Text</button><button onClick={()=>set(null)}>Keep Original</button></>}
 {undo&&value===undo.accepted&&<button onClick={()=>{apply(undo.value);remember(null)}}>Undo</button>}
 </details>
}

const controls={
 layout:["Single","Double"],side:["Left","Right"],width:[25,46,1],paperSize:["a4","letter"],margin:[22,74,2],
 header:["Split","Stripe","Band","Rule","Box","Plain"],headerAlign:["left","center","right"],align:["left","justify","center"],
 font:["Inter, Arial","Arial","Georgia","Verdana","Times New Roman","Courier New"],size:[12,18,1],weight:[400,700,100],headingSize:[14,23,1],
 line:[1.15,1.85,.05],space:[2,14,1],gap:[6,28,1],headings:["Title","Uppercase"],divider:["none","solid","double","dotted"],
 contact:["Inline","Stacked"],skills:["Inline","List","Compact"],bullet:["•","–","▪","›"],date:["Original","Short","Long"],photo:["Left","Right"]
};
const labels={side:"Sidebar",width:"Sidebar %",space:"Paragraph gap",gap:"Section gap",size:"Font size",line:"Line height",weight:"Font weight",photo:"Photo position",align:"Text alignment"};
export const palette=id=>[RESUME_TEMPLATES.find(t=>t.id===id)?.defaultAccent||"#17438c","#126252","#783c73","#263247"];
export default function StudioTools({panel,doc,save,edit,target,onTarget}){
 const [add,choose]=useState(extras[0]);
 const p=doc.snapshot,id=doc.selectedTemplate,settings=doc.customization||{},c=styleFor(id,settings);
 const update=patch=>save({...doc,customization:{...settings,...patch}});
 const list=sections(id,p,c),order=list.map(x=>x.key);
 function move(key,to){
   if(!order.includes(key)||to<0||to>=order.length)return;
   order.splice(order.indexOf(key),1);order.splice(to,0,key);update({order});
 }
 if(panel==="Design")return <div className={s.box}>
 <div className={s.row}>{palette(id).map(color=><button key={color} aria-label={"Accent "+color} style={{backgroundColor:color,minHeight:28}} onClick={()=>update({accentColor:color})}/>)}</div>
 <div className={s.fields}>
 {Object.entries({accentColor:"Accent",headingColor:"Headings",ink:"Text"}).map(([key,title])=><label key={key}>{title}<input type="color" value={c[key]} onChange={e=>update({[key]:e.target.value})}/></label>)}
 {Object.entries(controls).map(([key,items])=>{
 if(c.layout==="Single"&&["side","width"].includes(key)||key==="photo"&&!c.showPhoto)return null;
 return <label key={key}>{labels[key]||key.replace(/[A-Z]/g,x=>" "+x.toLowerCase()).replace(/^./,x=>x.toUpperCase())}
 {typeof items[0]==="number"?<>{c[key]}<input type="range" min={items[0]} max={items[1]} step={items[2]} value={c[key]} onChange={e=>update({[key]:+e.target.value})}/></>:<select aria-label={labels[key]||key.replace(/[A-Z]/g,x=>" "+x.toLowerCase()).replace(/^./,x=>x.toUpperCase())} value={c[key]} onChange={e=>update({[key]:e.target.value})}>{items.map(x=><option key={x}>{x}</option>)}</select>}</label>})}
 </div>
 {["numbers","initials"].map(key=><label className={s.check} key={key}><input type="checkbox" checked={c[key]} onChange={e=>update({[key]:e.target.checked})}/>{key==="numbers"?"Page numbers":"Company initials"}</label>)}
 <button onClick={()=>update(Object.fromEntries([...Object.keys(controls),"numbers","initials","accentColor","headingColor","ink"].map(k=>[k,styleFor(id)[k]])))}>Reset design</button>
 </div>;
 if(panel==="Add Section"||panel==="Rearrange")return <div className={s.box}>
 <label>New section<select value={add} onChange={e=>choose(e.target.value)}>{extras.map(t=><option key={t}>{t}</option>)}</select></label>
 <button onClick={()=>{
 const index=p.customResumeSections.length;
 save({...doc,snapshot:{...p,customResumeSections:[...p.customResumeSections,{id:crypto.randomUUID(),sectionTitle:add,content:""}]}});
 edit("custom:"+index,index);
 }}>Add section</button>
 {list.map(({key,title,hidden,secondary},i)=><div className={s.row} draggable key={key} onDragStart={e=>e.dataTransfer.setData("text/plain",key)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData("text/plain"),i)}}>
 <input aria-label={"Heading "+title} value={c.titles?.[key]??title} onChange={e=>update({titles:{...c.titles,[key]:e.target.value}})}/>
 <button onClick={()=>edit(key)}>Edit</button>
 <button disabled={!i} aria-label={"Move up "+title} onClick={()=>move(key,i-1)}>↑</button>
 <button disabled={i===order.length-1} aria-label={"Move down "+title} onClick={()=>move(key,i+1)}>↓</button>
 <button onClick={()=>update({hidden:hidden?c.hidden.filter(x=>x!==key):[...(c.hidden||[]),key]})}>{hidden?"Restore":"Hide"}</button>
 {c.layout==="Double"&&<button onClick={()=>update({columns:{...c.columns,[key]:!secondary}})}>{secondary?"To main":"To sidebar"}</button>}
 </div>)}</div>;
 const {checks,missing}=inspect(p,id,c,target);
 const relevant=checks.filter(x=>x.ats===(panel==="ATS Check"));
 const passed=relevant.filter(x=>x.ok).length;
 return <div className={s.box}>
 <strong>{Math.round(100*passed/relevant.length)}% · {passed} of {relevant.length} checks passed</strong>
 <small>Equal-weight local checks estimate readability. Hiring outcomes vary.</small>
 {relevant.filter(x=>!x.ok).map((x,i)=><button key={i} onClick={()=>edit(x.key)}>{x.message} →</button>)}
 <label>Target job description
   <VoiceInput multiline ariaLabel="Voice Input for target job description">
     <textarea value={target} onChange={e=>onTarget(e.target.value)}/>
   </VoiceInput>
 </label>
 {!!missing.length&&<p>Review these terms against your experience · {missing.slice(0,20).join(", ")}</p>}
 <button onClick={()=>edit("professionalSummary")}>AI Improve summary</button>
 </div>
}
