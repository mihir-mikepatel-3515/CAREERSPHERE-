"use client";

import { designs } from "../../focus/galleryData";
import Link from "next/link";
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/apiClient";
import { defaults } from "@/lib/siteDefaults";
import { normalizeSpeechToText } from "@/lib/speech/registry.mjs";
import SpeechToTextTab, { SpeechToTextPreview } from "./SpeechToTextTab";
import styles from "./editor.module.css";

const endpoint = "/api/admin/content";
const sections = {
  home:"Hero & notices",faqs:"FAQ",templates:"Templates",links:"Footer & social links",footer:"Support",speechToText:"Speech-to-Text",
};
const fields = {
  home:["eyebrow","title","accent","description","notice"],
  footer:["footer","support"], pillars:["title","text"],features:["title","text"],
  products:["kicker","title","text","cta","href"],faqs:["q","a"],links:["group","label","href"],
};
const labels = {eyebrow:"Eyebrow",title:"Heading",accent:"Highlighted heading",description:"Introduction",
  notice:"Announcement · clear to disable",support:"Support information",footer:"Footer description",
  text:"Description",kicker:"Section label",cta:"Button label",href:"Destination",q:"Question",a:"Answer",
  group:"Group",label:"Link label"};
const empty = {faqs:{q:"",a:""},links:{group:"Social",label:"",href:""}};

export default function ContentEditor() {
  const [record,setRecord] = useState(null);
  const [section,setSection] = useState("home");
  const [busy,setBusy] = useState(false);
  const [dirty,setDirty] = useState(false);
  const [status,setStatus] = useState("");
  const [confirm,setConfirm] = useState(false);
  const [error,setError] = useState("");

  useEffect(()=>{
    const controller = new AbortController();
    adminApi(endpoint,{signal:controller.signal}).then(setRecord).catch(e=>{
      if (!controller.signal.aborted) setError(e.message);
    });
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    if (!dirty) return;
    function warn(e){e.preventDefault();e.returnValue=true;}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);

  if (!record) return <p role={error?"alert":"status"}>{error || "Loading website content…"}</p>;
  const copy = record.content;
  const list = Array.isArray(copy[section]);
  const items = list ? copy[section] : [copy];

  function edit(content) {
    setRecord({...record,content});
    setDirty(true);
    setConfirm(false);
    setStatus("");
    setError("");
  }

  function replace(index,patch) {
    if (!list) return edit({...copy,...patch});
    edit({...copy,[section]:items.map((item,i)=>index===i ? {...item,...patch} : item)});
  }

  async function restore(id) {
    if (dirty && !window.confirm("Discard unsaved edits and load this version?")) return;
    setBusy(true);
    try {
      const restored = id ? (await adminApi(endpoint+"?revision="+id)).content : defaults;
      edit(restored);
      setStatus("Version loaded into the editor. Review and save or publish it.");
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function save(publish) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    setConfirm(false);
    try {
      const {id} = await adminApi(endpoint,{method:"POST",body:JSON.stringify({expected:record.latest,publish,content:copy})});
      setRecord({...record,latest:id,live:publish?id:record.live,
        liveSpeechToText:publish?normalizeSpeechToText(copy.speechToText):record.liveSpeechToText,
        history:[{id,published:publish,created_at:new Date().toISOString()},...record.history].slice(0,40)});
      setDirty(false);
      setStatus(publish ? "Published version "+id+"." : "Draft "+id+" saved. The live website is unchanged.");
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }

  function move(index,direction) {
    const next = [...items];
    next.splice(index+direction,0,...next.splice(index,1));
    edit({...copy,[section]:next});
  }

  return <div className={styles.editor}>
    <header>
      <div><h1>Website content</h1>
        <p>Live · {record.live || "Original"} · {dirty ? "Unsaved edits" : "Editing "+(record.latest || "original copy")}</p>
      </div>
      <div className={styles.actions}>
        <button disabled={busy || !dirty} onClick={()=>save(false)}>Save draft</button>
        <button disabled={busy || confirm || (!dirty && record.latest===record.live)} data-publish="" className={styles.primary} onClick={()=>setConfirm(true)}>Publish</button>
      </div>
    </header>
    {confirm && <div className={styles.confirm} role="group" aria-label="Confirm publication">
      <strong>Publish all sections to this website?</strong>
      <button disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button>
      <button disabled={busy} onClick={()=>save(true)}>Confirm publish</button>
    </div>}
    <p role="status" aria-live="polite">{busy?"Saving or loading content…":status}</p>
    {error && <p role="alert">{error}</p>}
    <nav aria-label="Content sections">
      {Object.entries(sections).map(([key,text])=><button key={key} aria-pressed={section===key} onClick={()=>setSection(key)}>{text}</button>)}
      <Link href="/admin/settings">Contact details</Link>
    </nav>
    <div className={styles.columns}>
      <fieldset disabled={busy}>
        <legend>{sections[section]}</legend>
        {section==="links" && <p>Use a website path or an HTTPS address. Matching group names appear together.</p>}
        {section==="speechToText" ? (
          <SpeechToTextTab
            value={copy.speechToText}
            disabled={busy}
            onChange={(nextSpeech) => edit({ ...copy, speechToText: nextSpeech })}
          />
        ) : section==="templates"?designs.map(d=>{
          const hidden=copy.hiddenTemplates||[];
          const active=!hidden.includes(d.id);
          const last=active&&!designs.some(t=>t.type===d.type&&t.id!==d.id&&!hidden.includes(t.id));
          return <label key={d.id}><input type="checkbox" checked={active} disabled={last}
            onChange={()=>edit({...copy,hiddenTemplates:active?[...hidden,d.id]:hidden.filter(id=>id!==d.id)})}/>{d.name}</label>;
        }):items.map((item,index)=><section key={section+index}>
          {list && <strong>{sections[section]} · {index+1}</strong>}
          {fields[section].map(key=>{
            const props={value:item[key],onChange:e=>replace(index,{[key]:e.target.value})};
            return <label key={key}>{labels[key]}
              {["text","a","description","footer","support","notice"].includes(key) ?
                <textarea rows={3} {...props}/> : <input {...props}/>}
            </label>;
          })}
          {section==="products" && item.highlights.map((text,i)=><label key={i}>Highlight {i+1}
            <input value={text} onChange={e=>replace(index,{highlights:item.highlights.map((value,j)=>i===j?e.target.value:value)})}/>
          </label>)}
          {empty[section] && <div className={styles.actions}>
            <button disabled={!index} onClick={()=>move(index,-1)}>Move up</button>
            <button disabled={index===items.length-1} onClick={()=>move(index,1)}>Move down</button>
            <button disabled={items.length===1} onClick={()=>edit({...copy,[section]:items.filter((_,i)=>index!==i)})}>Remove</button>
          </div>}
        </section>)}
        {empty[section] && <button disabled={items.length >= (section==="faqs"?20:32)} onClick={()=>edit({...copy,[section]:[...items,empty[section]]})}>
          {section==="faqs"?"Add FAQ":"Add link"}
        </button>}
      </fieldset>
      <aside>
        <article className={styles.preview} aria-label="Content preview">
          <small>Preview · {sections[section]}</small>
          {section==="speechToText"?<SpeechToTextPreview draftConfig={copy.speechToText} liveConfig={record.liveSpeechToText} />:section==="templates"?<p>Visible in new documents · {designs.filter(d=>!copy.hiddenTemplates?.includes(d.id)).length}. Existing documents keep their original design.</p>:section==="home" ? <>
            {copy.notice && <p className="site-notice">{copy.notice}</p>}
            <small>{copy.eyebrow}</small><h2>{copy.title} <span>{copy.accent}</span></h2><p>{copy.description}</p>
          </> : section==="footer" ? <><p>{copy.footer}</p><p>{copy.support}</p></> :
          items.map((item,index)=><section key={index}>
            <small>{item.kicker || item.group}</small>
            <h3>{item.title || item.q || item.label}</h3>
            <p>{item.a || item.text}</p>
            {item.highlights?.map((point,i)=><p key={i}>· {point}</p>)}
            {item.href && <p>{item.cta} → {item.href}</p>}
          </section>)}
        </article>
        <article><h2>Version history</h2>
          <p>Restore loads a copy without changing the live site.</p>
          <button disabled={busy} onClick={()=>restore(0)}>Restore original</button>
          {record.history.map(row=><section key={row.id}>
            <strong>{row.published?"Published":"Draft"} · {row.id}</strong>
            <p>{new Date(row.created_at).toLocaleString()}</p>
            <button disabled={busy} onClick={()=>restore(row.id)}>Restore version {row.id}</button>
          </section>)}
        </article>
      </aside>
    </div>
  </div>;
}
