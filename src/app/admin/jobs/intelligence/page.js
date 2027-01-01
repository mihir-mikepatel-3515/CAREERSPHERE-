"use client";

import CompatibilityEvidence from "@/app/components/jobs/CompatibilityEvidence";
import { useCallback, useEffect, useState } from "react";

const endpoint = "/api/admin/job-intelligence";
const queueStatuses = ["all","active-verified","flagged","invalid","duplicates","translated","translation-failed","pending","employer","government","cross-verified","admin-reviewed","conflicting","suspicious","rejected","expired"];
const outcomes = {
  open:"The official provider confirmed an open vacancy.",closed:"The official provider confirmed closure.",
  conflicting:"The official source returned conflicting vacancy evidence.",unavailable:"The official provider did not confirm the vacancy.",
  rechecked:"The employer posting remains open.",
  corroborated:"Employer posting corroborated. Review the mandatory requirements before approving.",
  "official-closed":"The linked employer posting is closed.",
  "publisher-expired":"The publisher deadline has passed.",
  "unsupported-link":"Enter an exact supported ATS posting or a posting on an authorized employer domain.",
  "unconfigured-employer":"The employer identity for this ATS board has not been configured.",
  undated:"The employer posting lacks a reliable publication date.",
  "not-eligible":"This vacancy cannot be corroborated in its current state.",
  stale:"The vacancy changed while the check was running.",idle:"No eligible work is due.",
  translated:"English translation saved.",failed:"Translation failed. The original is still available.",
  queued:"Recalculation queued.",
  disabled:"Automatic translation is disabled.","model-unavailable":"The local embedding model is unavailable.",
};

function reviewSelection(job) {
  return {
    id:job.id,canCorroborate:job.canCorroborate,title:job.title,decision:"admin-reviewed",
    applicationUrl:job.apply_url || job.source_url || "",publicationDate:job.original_posted_at?.slice(0,10) || "",
    note:"",requirements:JSON.stringify(job.requirements || {},null,2),
  };
}

const decisions = ["admin-reviewed","conflicting","suspicious","rejected","expired"];

export default function JobIntelligencePage() {
  const [data,setData] = useState(null);
  const [settings,setSettings] = useState(null);
  const [status,setStatus] = useState("pending");
  const [queueSource,setQueueSource] = useState("");
  const [queuePage,setQueuePage] = useState(1);
  const [selection,setSelection] = useState(null);
  const [publisherLink,setPublisherLink] = useState("");
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [provider,setProvider] = useState("");
  const [profileId,setProfileId] = useState("");
  const [vacancyId,setVacancyId] = useState("");
  const [report,setReport] = useState(null);
  const [busy,setBusy] = useState(false);

  const load = useCallback(async (signal,keepDraft = false) => {
    const params = new URLSearchParams({status,page:String(queuePage)});
    if (queueSource) params.set("source",queueSource);
    const res = await fetch(`${endpoint}?${params}`,{signal,cache:"no-store"});
    if (!res.ok) throw Error("Unable to load job intelligence.");
    const value = await res.json();
    if (signal?.aborted) return;
    setData(value);
    if (!keepDraft) setSettings(value.settings);
  },[status,queueSource,queuePage]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal).catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      });
    });
    return () => controller.abort();
  },[load]);

  const pending = data?.recalculations.some(run => ["queued","running"].includes(run.status));
  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    const timer = setInterval(() => void load(controller.signal,true).catch(() => {}),3000);
    return () => { clearInterval(timer); controller.abort(); };
  },[pending,load]);

  function showRecords(filter,source = "") {
    setSelection(null);
    setStatus(filter);
    setQueueSource(source);
    setQueuePage(1);
    document.getElementById("vacancy-review")?.scrollIntoView({block:"start"});
  }

  function change(key,value) { setSettings(previous => ({ ...previous,[key]:value })); }
  function changeSearch(key,value) {
    setSettings(previous=>({...previous,search:{...previous.search,[key]:value}}));
  }

  async function write(method,body) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(endpoint,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result = await res.json();
      if (!res.ok) throw Error(result.message || "Unable to save.");
      if (result.report) { setReport(result.report); return; }
      if (result.reviewJob) { setSelection(reviewSelection(result.reviewJob)); return; }
      if (result.interpretation) {
        setSelection(current => current?.id===body.jobId ? {...current,interpretation:result.interpretation} : current);
        return;
      }
      if (result.discovery) {
        setSelection(current => current?.id===body.jobId ? {...current,discovery:result.discovery} : current);
        return;
      }
      if (body.action === "corroborate" && result.outcome === "corroborated") {
        setSelection(current => current?.id === body.jobId ? {...current,
          publicationDate:result.publication.slice(0,10),applicationUrl:result.application,
          verifiedSubmissionUrl:result.candidateApplication || result.application,employerEvidence:result} : current);
      }
      await load(undefined,method === "POST");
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
      <div role="group" aria-label="Vacancy statistics">
        {[
          ["all",data.metrics.indexed,"indexed"],["active-verified",data.metrics.verified,"active verified"],
          ["expired",data.metrics.expired,"expired"],["flagged",data.metrics.flagged,"flagged"],
          ["conflicting",data.metrics.conflicting,"conflicting"],["suspicious",data.metrics.suspicious,"suspicious"],
          ["pending",data.metrics.pending,"pending"],["cross-verified",data.metrics.crossVerified,"cross-verified"],
          ["duplicates",data.metrics.duplicates,"duplicates"],["translated",data.metrics.translated,"translated"],
          ["translation-failed",data.metrics.translationFailed,"translation failures"],["invalid",data.metrics.invalidLinks,"invalid links"],
        ].map(([filter,count,label]) => <button type="button" key={filter} aria-controls="vacancy-review"
          className="cs-admin-btn-secondary" onClick={() => showRecords(filter)}>{count} {label}</button>)}
      </div>
      <p>{data.metrics.checked} official checks · {data.metrics.embedded} embedded</p>
      <p><a href="/admin/jobs/sync">Last successful sync</a>{" "}
        {data.metrics.lastSync ? new Date(data.metrics.lastSync.created_at).toLocaleString() : "Unavailable"}</p>
      <details><summary>Indexed vacancies by provider</summary>
        <ul>{Object.entries(data.metrics.providers || {}).map(([provider,count]) => <li key={provider}><button type="button" className="cs-admin-btn-secondary" onClick={() => showRecords("all",provider)}>{provider} · {count}</button></li>)}</ul>
      </details>
      <details><summary>Provider verification status</summary>
        <ul>{data.metrics.sources.map(source => <li key={source.source}>
          {source.source} · {source.active} active · {source.verified_active} verified · {source.open_checks} open checks · {source.closed_checks} closed · {source.conflicts} conflicts · {source.unavailable} unavailable
        </li>)}</ul>
      </details>
      <h2>Vacancy processing</h2>
      <label>Official provider <select value={provider} onChange={e => setProvider(e.target.value)}>
        <option value="">Any supported official provider</option>
        {["jobtech","greenhouse","lever","ashby","smartrecruiters","teaching-vacancies"].map(value => <option key={value}>{value}</option>)}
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
      <form onSubmit={event => {
        event.preventDefault();
        const categories = [...new Set((settings.search?.categories || []).map(value=>value.trim()).filter(Boolean))];
        void write("PUT",{settings:{...settings,search:{...settings.search,categories}},revision:data.revision});
      }}>
        <h2>Matching settings</h2>
        <p>Mandatory eligibility, verified vacancy status, expiry, and the 20% minimum recommendation floor (80%+ = Excellent Match) are enforced for every recommendation. The separate 20% Master Profile unlock threshold is unchanged.</p>
        <label><input type="checkbox" checked={settings.enabled} onChange={e => change("enabled",e.target.checked)} /> Job matching enabled</label>
        <label><input type="checkbox" checked={settings.translation} onChange={e => change("translation",e.target.checked)} /> Automatic English translation for supported sources</label>
        <label><input type="checkbox" checked={settings.crossVerification} onChange={e => change("crossVerification",e.target.checked)} /> Automatic cross-source verification</label>
        <div><label>Minimum compatibility <input value={settings.minimumScore} type="number" min="20" max="100" step=".01" required onChange={e => change("minimumScore",Number(e.target.value))} /></label></div>
        <div><label>Maximum age in days <input value={settings.maximumAge} type="number" min="1" max="30" required onChange={e => change("maximumAge",Number(e.target.value))} /></label></div>
        <div><label>Refresh interval in seconds <input value={settings.refreshSeconds} type="number" min="30" max="900" required onChange={e => change("refreshSeconds",Number(e.target.value))} /></label></div>
        <div><label>Default sort <select value={settings.sort} onChange={e => change("sort",e.target.value)}>
          {Object.entries({"best-match":"Highest match",relevance:"Most relevant",newest:"Newest",nearest:"Nearest","salary-desc":"Highest salary","salary-asc":"Lowest salary",deadline:"Application deadline",verified:"Recently verified"})
            .map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select></label></div>
        <fieldset><legend>Candidate search</legend>
          <label><input type="checkbox" checked={settings.search?.typoTolerance ?? true}
            onChange={event=>changeSearch("typoTolerance",event.target.checked)} /> Typo tolerance</label>
          <label><input type="checkbox" checked={settings.search?.equivalentTitles ?? true}
            onChange={event=>changeSearch("equivalentTitles",event.target.checked)} /> Equivalent job titles</label>
          <label><input type="checkbox" checked={settings.search?.sponsorshipFilters ?? true}
            onChange={event=>changeSearch("sponsorshipFilters",event.target.checked)} /> Verified sponsorship and work authorization filters</label>
          <label>Available job categories, separated by commas <input value={(settings.search?.categories || []).join(",")}
            maxLength={1000} onChange={event=>changeSearch("categories",event.target.value.split(","))} /></label>
          <p><a href="/admin/jobs/sync">Manage provider availability</a></p>
        </fieldset>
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
        <CompatibilityEvidence report={report} />
        <p>Matching preview execution · {report.elapsedMs} ms</p>
      </section>}
      {data.recalculations.length > 0 && <details open><summary>Recalculation progress</summary>
        <ul>{data.recalculations.map(run => <li key={run.id}>
          {data.previewProfiles.find(profile => profile.profile_id === run.profile_id)?.label || "QA profile"} · Revision {run.revision} · {run.status}
          {run.eligible_total != null && ` · ${run.eligible_total} eligible vacancies`}
          {run.duration_ms != null && ` · ${run.duration_ms} ms`}
        </li>)}</ul>
      </details>}
      <h2 id="vacancy-review">Vacancy review</h2>
      <form onSubmit={event => {
        event.preventDefault();
        void write("POST",{action:"find-publisher",link:publisherLink});
      }}>
        <label>Publisher vacancy URL <input type="url" value={publisherLink} onChange={event => setPublisherLink(event.target.value)} required maxLength={2000} /></label>
        <button type="submit" disabled={busy} className="cs-admin-btn-secondary">Find publisher vacancy</button>
      </form>
      <label>Review status <select value={status} onChange={e => showRecords(e.target.value,queueSource)}>
        {queueStatuses.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Review provider <select value={queueSource} onChange={e => showRecords(status,e.target.value)}>
        <option value="">All providers</option>
        {Object.keys(data.metrics.providers || {}).map(value => <option key={value}>{value}</option>)}
      </select></label>
      <ul>{data.queue.map(job => <li key={job.id}>
        <strong>{job.title}</strong> · {job.company} · {job.source}{" "}
        {job.corroborating_sources?.length > 0 && <span>Also listed by {job.corroborating_sources.join(", ")}{" "}</span>}
        {/^https:\/\//i.test(job.source_url) && <a href={job.source_url} target="_blank" rel="noreferrer">Original source</a>}{" "}
        {/^https:\/\//i.test(job.employer_url) && <a href={job.employer_url} target="_blank" rel="noreferrer">Employer website</a>}{" "}
        {/^https:\/\//i.test(job.apply_url) && <a href={job.apply_url} target="_blank" rel="noreferrer">Application</a>}{" "}
        {(["pending","employer","government"].includes(job.verification_status) || job.requirements?.longRunning === true) && ["jobtech","greenhouse","lever","ashby","smartrecruiters","teaching-vacancies"].includes(job.source) &&
          <button type="button" className="cs-admin-btn-secondary" disabled={busy} onClick={() => void write("POST",{action:"verify",jobId:job.id,source:job.source})}>Check this vacancy</button>}{" "}
        <button className="cs-admin-btn-secondary" type="button" onClick={() => setSelection(reviewSelection(job))}>Review</button>
      </li>)}</ul>
      {!data.queue.length && <p>No vacancies match this review filter.</p>}
      <nav aria-label="Vacancy review pages">
        <button type="button" className="cs-admin-btn-secondary" disabled={queuePage === 1} onClick={() => setQueuePage(page => page-1)}>Previous review page</button>{" "}
        Page {queuePage}{" "}
        <button type="button" className="cs-admin-btn-secondary" disabled={!data.hasMore} onClick={() => setQueuePage(page => page+1)}>Next review page</button>
      </nav>
      {selection && <form onSubmit={event => {
        event.preventDefault();
        let requirements;
        try {
          requirements = JSON.parse(selection.requirements);
          delete requirements.requiresReview;
        } catch { setError("Requirements must be a valid JSON object."); return; }
        void write("PATCH",{requirements,id:selection.id,decision:selection.decision,note:selection.note,
          ...(selection.publicationDate ? {publicationDate:new Date(selection.publicationDate).toISOString()} : {}),
          ...(selection.applicationUrl ? {applicationUrl:selection.verifiedSubmissionUrl || selection.applicationUrl} : {}),
        });
      }}>
        <h3>Review {selection.title}</h3>
        <label>Decision <select value={selection.decision} onChange={e => setSelection({...selection,decision:e.target.value})}>
          {decisions.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Original publication date <input type="date" value={selection.publicationDate} onChange={e => setSelection({...selection,publicationDate:e.target.value})} /></label>
        <label>Official application URL <input type="url" value={selection.applicationUrl} onChange={e => setSelection({...selection,applicationUrl:e.target.value,verifiedSubmissionUrl:null,employerEvidence:null})} /></label>
        {selection.canCorroborate && <div>
          <label>Requisition ID <input value={selection.requisition || ""} maxLength={100}
            onChange={e => setSelection({...selection,requisition:e.target.value})} /></label>
          <button type="button" disabled={busy} className="cs-admin-btn-secondary"
            onClick={() => void write("POST",{action:"discover-employer",jobId:selection.id,requisition:selection.requisition})}>
            Find employer postings
          </button>{" "}
          <button type="button" disabled={busy} className="cs-admin-btn-secondary"
            onClick={() => void write("POST",{action:"corroborate",jobId:selection.id,link:selection.applicationUrl})}>
            Verify employer posting
          </button>
          {selection.discovery && <section aria-label="Employer source suggestions">
            {selection.discovery.authorizedDomains.length > 0 && <p>Authorized employer domains {selection.discovery.authorizedDomains.join(", ")}</p>}
            {!selection.discovery.suggestions.length && <p>No matching official posting in the catalog. Enter the exact official application URL above.</p>}
            <ul>{selection.discovery.suggestions.map(item => <li key={item.link}>
              <a href={item.link} target="_blank" rel="noreferrer">{item.provider} · {item.requisition}</a>{" "}
              {item.canonicalMatch && <span>Canonical URL match · </span>}
              <button type="button" className="cs-admin-btn-secondary"
                onClick={() => setSelection({...selection,applicationUrl:item.link,verifiedSubmissionUrl:null,employerEvidence:null})}>Use employer link</button>
            </li>)}</ul>
          </section>}
          {selection.employerEvidence && <details>
            <summary>Employer evidence</summary>
            {selection.employerEvidence.candidateApplication!==selection.employerEvidence.application &&
              <a href={selection.employerEvidence.application} target="_blank" rel="noreferrer">Verified employer posting</a>}
            {selection.employerEvidence.requisition && <p>Requisition {selection.employerEvidence.requisition}</p>}
            {selection.employerEvidence.officialDescription && <p>{selection.employerEvidence.officialDescription}</p>}
            {Object.keys(selection.employerEvidence.suggestedRequirements || {}).length > 0 &&
              <button type="button" className="cs-admin-btn-secondary" onClick={() => setSelection({...selection,
                requirements:JSON.stringify(selection.employerEvidence.suggestedRequirements,null,2)})}>Use extracted requirements</button>}
          </details>}
          <p>Verified employer links are rechecked by the scheduled worker while the listing is active.</p>
        </div>}
        <button type="button" disabled={busy} className="cs-admin-btn-secondary"
          onClick={() => void write("POST",{action:"interpret-requirements",jobId:selection.id})}>Extract requirements</button>
        {selection.interpretation && <section aria-label="Requirement findings">
          {selection.interpretation.findings.length ? <>
            <ul>{selection.interpretation.findings.map(({field,value,quote},index) =>
              <li key={index}>{field} · {value} <q>{quote}</q></li>)}</ul>
            <button type="button" className="cs-admin-btn-secondary" onClick={() => {
              try {
                setSelection({...selection,requirements:JSON.stringify({...JSON.parse(selection.requirements),
                  ...selection.interpretation.requirements},null,2)});
              } catch { setError("Requirements must be valid JSON before adding suggestions."); }
            }}>Add findings to review</button>
          </> : <p>No requirements could be confirmed from the source text.</p>}
        </section>}
        <label>Structured requirements <textarea rows={8} value={selection.requirements} onChange={e => setSelection({...selection,requirements:e.target.value})} /></label>
        <label>Verification evidence <textarea required minLength={8} value={selection.note} onChange={e => setSelection({...selection,note:e.target.value})} /></label>
        <button disabled={busy} className="cs-admin-btn" type="submit">Save review</button>
      </form>}
    </>}
  </div>;
}
