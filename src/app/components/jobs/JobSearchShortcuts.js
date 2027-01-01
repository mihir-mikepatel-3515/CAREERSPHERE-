"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./AggregatedJobBoard.module.css";

export default function JobSearchShortcuts({filters,ready}) {
  const [recent,setRecent] = useState([]);
  const [name,setName] = useState("");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");

  async function loadRecent() {
    const response = await fetch("/api/jobs/search-history",{cache:"no-store"}).catch(()=>null);
    if (response?.ok) setRecent((await response.json()).recent || []);
    else setNotice("Recent searches are unavailable.");
  }

  async function save() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/job-alerts",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({name,filters,searchMode:"candidate"})});
      const result = await response.json();
      if (!response.ok) throw Error(result.message);
      setNotice("Search saved.");
      setName("");
    } catch (error) {
      setNotice(error.message || "Unable to save this search.");
    } finally { setBusy(false); }
  }

  async function clear() {
    const response = await fetch("/api/jobs/search-history",{method:"DELETE"}).catch(()=>null);
    if (response?.ok) setRecent([]);
    else setNotice("Unable to clear recent searches.");
  }

  return <details className={styles.geoStatus} onToggle={event=>{ if (event.currentTarget.open) void loadRecent(); }}>
    <summary>Saved &amp; recent searches</summary>
    <form onSubmit={event=>{event.preventDefault();void save();}}>
      <label>Search name <input value={name} maxLength={100} onChange={event=>setName(event.target.value)} required /></label>{" "}
      <button type="submit" disabled={!ready || !name.trim() || busy} className={styles.secondaryBtn}>Save search</button>{" "}
      <Link href="/candidate/saved-searches">View saved searches</Link>
      {!ready && <p>Run a search before saving its filters. Live GPS searches stay private to this visit.</p>}
    </form>
    {notice && <p role="status">{notice}</p>}
    <h3>Recent searches</h3>
    {recent.length ? <>
      <ul>{recent.map(({search_key,filters:entry})=><li key={search_key}>
        <a href={`/candidate/jobs?${new URLSearchParams(entry)}`}>
          {[entry.q || entry.title || entry.employer,entry.city || entry.location || entry.postalCode,entry.workMode,entry.category]
            .filter(Boolean).join(" · ") || "All eligible jobs"}
        </a>
      </li>)}</ul>
      <button type="button" onClick={()=>void clear()} className={styles.secondaryBtn}>Clear recent searches</button>
    </> : <p>No recent searches.</p>}
  </details>;
}
