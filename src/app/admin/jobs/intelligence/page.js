"use client";

import { useEffect, useState } from "react";

const endpoint = "/api/admin/job-intelligence";
const queueStatuses = ["pending","employer","government","cross-verified","admin-reviewed","conflicting","suspicious","rejected","expired"];
const outcomes = {
  open:"The official provider confirmed an open vacancy.",closed:"The official provider confirmed closure.",
  conflicting:"The official source returned conflicting vacancy evidence.",unavailable:"The official provider did not confirm the vacancy.",
  stale:"The vacancy changed while the check was running.",idle:"No eligible work is due.",
  translated:"English translation saved.",failed:"Translation failed. The original is still available.",
  queued:"Recalculation queued.",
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
  const [provider,setProvider] = useState("");
  const [profileId,setProfileId] = useState("");
  const [vacancyId,setVacancyId] = useState("");
  const [report,setReport] = useState(null);
  const [busy,setBusy] = useState(false);

  async function load(next,signal,keepDraft = false) {
    const res = await fetch(`${endpoint}?status=${next}`,{signal,cache:"no-store"});
    if (!res.ok) throw Error("Unable to load job intelligence.");
    const value = await res.json();
    if (signal?.aborted) return;
    setData(value);
    if (!keepDraft) setSettings(value.settings);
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

  const pending = data?.recalculations.some(run => ["queued","running"].includes(run.status));
  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    const timer = setInterval(() => void load(status,controller.signal,true).catch(() => {}),3000);
    return () => { clearInterval(timer); controller.abort(); };
  },[pending,status]);

  function change(key,value) { setSettings(previous => ({ ...previous,[key]:value })); }

  async function write(method,body) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(endpoint,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result = await res.json();
      if (!res.ok) throw Error(result.message || "Unable to save.");
      if (result.report) { setReport(result.report); return; }
      await load(status,undefined,method === "POST");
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
      <p>{data.metrics.invalidLinks} application links flagged invalid</p>
      <details><summary>Provider verification status</summary>
        <ul>{data.metrics.sources.map(source => <li key={source.source}>
          {source.source} · {source.active} active · {source.verified_active} verified · {source.open_checks} open checks · {source.closed_checks} closed · {source.conflicts} conflicts · {source.unavailable} unavailable
        </li>)}</ul>
      </details>
      <h2>Vacancy processing</h2>
      <label>Official provider <select value={provider} onChange={e => setProvider(e.target.value)}>
        <option value="">Any supported official provider</option>
        {["jobtech","greenhouse","lever","ashby","smartrecruiters"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"verify",...(provider ? {source:provider} : {})})}>Check next official vacancy</button>{" "}
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"translate"})}>Translate next vacancy</button>{" "}
      <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"index"})}>Index semantic search batch</button>
      {data.failedTranslations.length > 0 && <details><summary>Failed translations</summary>
        <ul>{data.failedTranslations.map(item => <li key={item.job_id}>
          {item.jobs?.title || "Vacancy"} · {item.source_language} · {item.attempts} attempts{" "}
          <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"translate",jobId:item.job_id})}>Retry translation</button>
        </li>)}</ul>
      </details>}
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
        {data.history.length ? <ol>{data.history.map(entry => <li key={entry.revision}>Revision {entry.revision} · {new Date(entry.created_at).toLocaleString()} · {entry.settings.minimumScore}% minimum{" "}
          <button type="button" className="cs-admin-btn-secondary" disabled={busy || entry.revision === data.revision} onClick={() => void write("PUT",{restoreRevision:entry.revision,revision:data.revision})}>Restore revision {entry.revision}</button>
        </li>)}</ol> : <p>No changes recorded.</p>}
      </details>
      <h2>Matching preview</h2>
      <label>Authorized QA profile <select value={profileId} onChange={event => { setProfileId(event.target.value); setReport(null); }}>
        <option value="">Select a profile</option>
        {data.previewProfiles.map(profile => <option key={profile.profile_id} value={profile.profile_id}>{profile.label}</option>)}
      </select></label>
      <label>Preview vacancy <select value={vacancyId} onChange={event => { setVacancyId(event.target.value); setReport(null); }}>
        <option value="">Select a vacancy from the review queue</option>
        {data.queue.map(job => <option key={job.id} value={job.id}>{job.title} · {job.company}</option>)}
      </select></label>
      <button type="button" className="cs-admin-btn-secondary" disabled={busy || !profileId || !vacancyId}
        onClick={() => void write("POST",{action:"preview",profileId,jobId:vacancyId,settings})}>Preview matching results</button>{" "}
      <button type="button" className="cs-admin-btn-secondary" disabled={busy || !profileId}
        onClick={() => void write("POST",{action:"recalculate",profileId})}>Recalculate eligible matches</button>
      {report && <section aria-label="Matching preview result">
        <h3>{report.title} · {report.company}</h3>
        <p>{report.match.visible ? "Recommended" : "Excluded"} · {report.match.score.toFixed(2)}% compatibility · {report.match.coverage}% evidence</p>
        <ul>{Object.entries(report.match.scoreBreakdown).map(([factor,value]) => <li key={factor}>{factor} · {value.toFixed(2)} points</li>)}</ul>
        <ul>{Object.entries(report.match.checks).map(([check,passed]) => <li key={check}>{check} · {passed ? "Passed" : "Failed"}</li>)}</ul>
        <p>Matching skills {report.match.matchingSkills.join(", ") || "Unavailable"}. Missing skills {report.match.missingSkills.join(", ") || "None"}.</p>
        <p>Relevant experience {report.match.months} months. Required minimum {report.match.minimumMonths ?? "Undisclosed"}.</p>
      </section>}
      {data.recalculations.length > 0 && <details open><summary>Recalculation progress</summary>
        <ul>{data.recalculations.map(run => <li key={run.id}>
          {data.previewProfiles.find(profile => profile.profile_id === run.profile_id)?.label || "QA profile"} · Revision {run.revision} · {run.status}
          {run.eligible_total != null && ` · ${run.eligible_total} eligible vacancies`}
        </li>)}</ul>
      </details>}
      <h2>Vacancy review</h2>
      <label>Review status <select value={status} onChange={e => { setStatus(e.target.value); setSelection(null); }}>
        {queueStatuses.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <ul>{data.queue.map(job => <li key={job.id}>
        <strong>{job.title}</strong> · {job.company} · {job.source}{" "}
        {job.corroborating_sources?.length > 0 && <span>Also listed by {job.corroborating_sources.join(", ")}{" "}</span>}
        {/^https:\/\//i.test(job.source_url) && <a href={job.source_url} target="_blank" rel="noreferrer">Original source</a>}{" "}
        {["pending","employer","government"].includes(job.verification_status) && ["jobtech","greenhouse","lever","ashby","smartrecruiters"].includes(job.source) &&
          <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"verify",jobId:job.id,source:job.source})}>Check this vacancy</button>}{" "}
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
