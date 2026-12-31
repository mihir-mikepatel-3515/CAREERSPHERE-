"use client";

import { useEffect, useState } from "react";

const endpoint = "/api/admin/job-intelligence";
const queueStatuses = ["pending","employer","government","cross-verified","admin-reviewed","conflicting","suspicious","rejected","expired"];
const outcomes = {
  open:"The official provider confirmed an open vacancy.",closed:"The official provider confirmed closure.",
  conflicting:"The official source returned conflicting vacancy evidence.",unavailable:"The official provider did not confirm the vacancy.",
  stale:"The vacancy changed while the check was running.",idle:"No eligible work is due.",
  translated:"English translation saved.",failed:"Translation failed. The original is still available.",
  disabled:"Automatic translation is disabled.","model-unavailable":"The local embedding model is unavailable.",
};

const decisions = ["admin-reviewed","conflicting","suspicious","rejected","expired"];

export default function JobIntelligencePage() {
  const [data,setData] = useState(null);
  const [settings,setSettings] = useState(null);
  const [status,setStatus] = useState("pending");
  const [selection,setSelection] = useState(null);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);

  async function load(next,signal) {
    const res = await fetch(`${endpoint}?status=${next}`,{signal,cache:"no-store"});
    if (!res.ok) throw Error("Unable to load job intelligence.");
    const value = await res.json();
    if (signal?.aborted) return;
    setData(value);
    setSettings(value.settings);
  }

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(status,controller.signal).catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      });
    });
    return () => controller.abort();
  },[status]);

  function change(key,value) { setSettings(previous => ({ ...previous,[key]:value })); }

  async function write(method,body) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(endpoint,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result = await res.json();
      if (!res.ok) throw Error(result.message || "Unable to save.");
      await load(status);
      if (method === "PATCH") setSelection(null);
      if (method === "POST") {
        setMessage(result.outcome === "indexed" ? `Indexed ${result.count} vacancies for semantic search.` : outcomes[result.outcome]);
      } else setMessage(method === "PATCH" ? "Vacancy review saved." : "Matching settings saved. New searches use them immediately.");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="cs-admin-card">
    <h1>Job intelligence</h1>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!data || !settings ? <p role="status">Loading job intelligence…</p> : <>
      <p>{data.metrics.indexed} indexed · {data.metrics.verified} active verified · {data.metrics.expired} expired · {data.metrics.flagged} flagged</p>
      <p>{data.metrics.pending} pending · {data.metrics.crossVerified} cross-verified · {data.metrics.duplicates} duplicate application URLs · {data.metrics.checked} official checks</p>
      <p>{data.metrics.translated} translated · {data.metrics.translationFailed} translation failures · {data.metrics.embedded} embedded</p>
      <p>Last successful sync {data.metrics.lastSync ? new Date(data.metrics.lastSync.created_at).toLocaleString() : "Unavailable"}</p>
      <details><summary>Indexed vacancies by provider</summary>
        <ul>{Object.entries(data.metrics.providers || {}).map(([provider,count]) => <li key={provider}>{provider} · {count}</li>)}</ul>
      </details>
      <h2>Vacancy processing</h2>
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"verify"})}>Check next official vacancy</button>{" "}
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"translate"})}>Translate next vacancy</button>{" "}
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"index"})}>Index semantic search batch</button>
      <form onSubmit={event => { event.preventDefault(); void write("PUT",{settings,revision:data.revision}); }}>
        <h2>Matching settings</h2>
        <p>Mandatory eligibility, verified vacancy status, expiry, and the 80% minimum floor are enforced for every recommendation.</p>
        <label><input type="checkbox" checked={settings.enabled} onChange={e => change("enabled",e.target.checked)} /> Job matching enabled</label>
        <label><input type="checkbox" checked={settings.translation} onChange={e => change("translation",e.target.checked)} /> Automatic English translation for supported sources</label>
        <div><label>Minimum compatibility <input value={settings.minimumScore} type="number" min="80" max="100" step=".01" required onChange={e => change("minimumScore",Number(e.target.value))} /></label></div>
        <div><label>Maximum age in days <input value={settings.maximumAge} type="number" min="1" max="30" required onChange={e => change("maximumAge",Number(e.target.value))} /></label></div>
        <div><label>Refresh interval in seconds <input value={settings.refreshSeconds} type="number" min="30" max="900" required onChange={e => change("refreshSeconds",Number(e.target.value))} /></label></div>
        <div><label>Default sort <select value={settings.sort} onChange={e => change("sort",e.target.value)}>
          {Object.entries({"best-match":"Highest match",newest:"Newest",nearest:"Nearest","salary-desc":"Highest salary","salary-asc":"Lowest salary",deadline:"Application deadline",verified:"Recently verified"})
            .map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select></label></div>
        <fieldset><legend>Matching weights</legend>
          {Object.entries(settings.weights).map(([key,value]) => <label key={key}>{key}{" "}
            <input type="number" required min="0" max="100" value={value} onChange={e => change("weights",{...settings.weights,[key]:Number(e.target.value)})} />
          </label>)}
        </fieldset>
        <button type="submit" className="cs-admin-btn" disabled={busy}>Save changes</button>{" "}
        <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => setSettings(data.defaults)}>Reset to defaults</button>
      </form>
      <details><summary>Configuration history</summary>
        {data.history.length ? <ol>{data.history.map(entry => <li key={entry.revision}>Revision {entry.revision} · {new Date(entry.created_at).toLocaleString()} · {entry.settings.minimumScore}% minimum</li>)}</ol> : <p>No changes recorded.</p>}
      </details>
      <h2>Vacancy review</h2>
      <label>Review status <select value={status} onChange={e => { setStatus(e.target.value); setSelection(null); }}>
        {queueStatuses.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <ul>{data.queue.map(job => <li key={job.id}>
        <strong>{job.title}</strong> · {job.company} · {job.source}{" "}
        {job.corroborating_sources?.length > 0 && <span>Also listed by {job.corroborating_sources.join(", ")}{" "}</span>}
        {/^https:\/\//i.test(job.source_url) && <a href={job.source_url} target="_blank" rel="noreferrer">Original source</a>}{" "}
        <button className="cs-admin-btn-secondary" type="button" onClick={() => setSelection({
          id:job.id,title:job.title,decision:"admin-reviewed",applicationUrl:job.apply_url || job.source_url || "",
          publicationDate:job.original_posted_at?.slice(0,10) || "",note:"",requirements:JSON.stringify(job.requirements || {},null,2),
        })}>Review</button>
      </li>)}</ul>
      {!data.queue.length && <p>No vacancies in this status.</p>}
      {selection && <form onSubmit={event => {
        event.preventDefault();
        let requirements;
        try {
          requirements = JSON.parse(selection.requirements);
          delete requirements.requiresReview;
        } catch { setError("Requirements must be a valid JSON object."); return; }
        void write("PATCH",{requirements,id:selection.id,decision:selection.decision,note:selection.note,
          ...(selection.publicationDate ? {publicationDate:new Date(selection.publicationDate).toISOString()} : {}),
          ...(selection.applicationUrl ? {applicationUrl:selection.applicationUrl} : {}),
        });
      }}>
        <h3>Review {selection.title}</h3>
        <label>Decision <select value={selection.decision} onChange={e => setSelection({...selection,decision:e.target.value})}>
          {decisions.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Original publication date <input type="date" value={selection.publicationDate} onChange={e => setSelection({...selection,publicationDate:e.target.value})} /></label>
        <label>Official application URL <input type="url" value={selection.applicationUrl} onChange={e => setSelection({...selection,applicationUrl:e.target.value})} /></label>
        <label>Structured requirements <textarea rows={8} value={selection.requirements} onChange={e => setSelection({...selection,requirements:e.target.value})} /></label>
        <label>Verification evidence <textarea required minLength={8} value={selection.note} onChange={e => setSelection({...selection,note:e.target.value})} /></label>
        <button disabled={busy} className="cs-admin-btn" type="submit">Save review</button>
      </form>}
    </>}
  </div>;
}
