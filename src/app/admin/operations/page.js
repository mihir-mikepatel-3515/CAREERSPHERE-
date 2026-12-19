"use client";

import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/apiClient";
import styles from "./operations.module.css";

const endpoint = "/api/admin/operations";
const tabs = ["Insights","Support","Announcements","Sync history","Activity"];
const date = value => new Date(value).toLocaleString();
const bytes = value => (value / 1048576).toFixed(2) + " MiB";

function Bars({title, values}) {
  const entries = Object.entries(values || {}).sort(([a],[b]) => a.localeCompare(b));
  const max = Math.max(1,...entries.map(entry => entry[1]));
  return <section><h2>{title}</h2>
    {!entries.length && <p>No records yet.</p>}
    {entries.map(([name,count]) => <div className={styles.bar} key={name}>
      <span>{name}</span><meter aria-label={name} max={max} value={count}/><strong>{count}</strong>
    </div>)}
  </section>;
}

function download(stats) {
  const lines = ["Metric,Count"];
  for (const [key,value] of Object.entries(stats)) {
    for (const [label,total] of Object.entries(typeof value === "object" ? value || {} : {"":value})) {
      lines.push('"' + (key + " " + label).replaceAll('"','""') + '",' + Number(total));
    }
  }
  const a = document.createElement("a");
  a.download = "careersphere-metrics.csv";
  a.href = URL.createObjectURL(new Blob([lines.join("\r\n")],{type:"text/csv"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
}

export default function Operations() {
  const [data,setData] = useState(null);
  const [tab,setTab] = useState(0);
  const [query,setQuery] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    adminApi(endpoint,{signal:controller.signal}).then(setData).catch(error => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  },[]);
  async function run(change,form) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (change) await adminApi(endpoint,{method:"POST",body:JSON.stringify(change)});
      form?.reset();
      setData(await adminApi(endpoint));
      setMessage(change ? "Saved" : "Refreshed");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  const stats = data?.stats;
  const rows = data && tab ? [[],data.tickets,data.updates,data.sync,data.log][tab]
    .filter(row => JSON.stringify(row).toLowerCase().includes(query.toLowerCase().trim())) : [];
  return <div className={styles.page}>
    <div className="cs-admin-page-head"><div><p className="cs-eyebrow">ADMINISTRATION</p><h1>Operations</h1></div>
      <button disabled={busy} onClick={() => run()}>Refresh</button></div>
    <nav aria-label="Operations">{tabs.map((title,i) => <button key={title} aria-pressed={tab===i}
      onClick={()=>{setTab(i);setQuery("");setMessage("");}}>{title}{i===1 && stats ? " ("+stats.tickets+")" : ""}</button>)}</nav>
    <p role="status">{message || (!data || busy ? "Loading…" : "")}</p>
    {stats && !tab && <>
      <div className={styles.grid}>
        {Object.entries({"Members":stats.members,"Saved jobs":stats.saved,"Applications":stats.applications,"Open support":stats.tickets,
          "Database":bytes(stats.databaseBytes),"Job indexes":bytes(stats.indexBytes),"Stored files":stats.storageFiles,"File volume":bytes(stats.storageBytes)})
          .map(([k,v])=><section key={k}><p>{k}</p><strong>{v}</strong></section>)}
      </div>
      <div className={styles.charts}>
        <Bars title="Active listings by source" values={stats.sources}/>
        <Bars title="Application stages" values={stats.statuses}/>
        <Bars title="Daily registrations · 30 days" values={stats.registrations}/>
        <Bars title="Synced data collections" values={stats.assets}/>
      </div>
      <button onClick={()=>download(stats)}>Export aggregate CSV</button>
    </>}
    {data && tab>0 && <>
      {tab===2 && <form onSubmit={event=>{event.preventDefault();run({kind:"draft",...Object.fromEntries(new FormData(event.currentTarget))},event.currentTarget);}}>
        <h2>New announcement</h2>
        <input required aria-label="Announcement title" placeholder="Title" name="title" minLength={2} maxLength={100}/>
        <textarea required aria-label="Announcement body" placeholder="Message for candidate notifications" name="body" minLength={2} maxLength={1500}/>
        <button disabled={busy}>Save draft</button>
      </form>}
      <input type="search" aria-label="Search records" placeholder={"Search latest "+(tab===3?50:100)+" records"} value={query} onChange={e=>setQuery(e.target.value)}/>
      {!rows.length && <p>No matching records.</p>}
      {rows.map((row,i)=>tab===1 ? <form key={row.id+row.updated_at} onSubmit={e=>{
        e.preventDefault();run({kind:"support",id:row.id,...Object.fromEntries(new FormData(e.currentTarget))});
      }}>
        <h2>{row.topic} · {row.name}</h2><small>{row.email} · {date(row.created_at)}</small><p>{row.message}</p>
        <select name="state" aria-label="Ticket status" defaultValue={row.state}>{["open","reviewing","resolved"].map(v=><option key={v}>{v}</option>)}</select>
        <textarea name="note" aria-label="Private note" placeholder="Private note" defaultValue={row.note} maxLength={2000}/>
        <button disabled={busy}>Update ticket</button>
      </form> : <section key={row.id || i}>
        <small>{date(row.created_at)}</small>
        {tab===2 ? <><h2>{row.title}</h2><p>{row.body}</p>
          <button disabled={busy} onClick={()=>{if(window.confirm(row.published?"Remove from candidate notifications?":"Publish to all candidates?"))run({kind:"publish",id:row.id,published:!row.published});}}>
            {row.published?"Unpublish":"Publish"}</button></>
        : tab===3 ? <p>{row.provider} · {row.status} · {row.fetched} fetched · {row.inserted} added · {row.failed} failed</p>
        : <p>{row.action} · {row.target} · Administrator {row.actor}</p>}
      </section>)}
    </>}
  </div>;
}
