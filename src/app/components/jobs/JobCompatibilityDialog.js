"use client";

import { useEffect, useRef, useState } from "react";
import CompatibilityEvidence from "./CompatibilityEvidence";
import styles from "./AggregatedJobBoard.module.css";

async function requestReport(jobId, signal, assist = false) {
  const response = await fetch("/api/jobs/compatibility", {
    method:"POST", headers:{"Content-Type":"application/json"},signal,
    body:JSON.stringify({jobId,assist}),
  });
  const body = await response.json();
  if (!response.ok) throw Error(body.message || "Unable to load compatibility details.");
  return body;
}

export default function JobCompatibilityDialog({job,onClose}) {
  const active = useRef(null);
  const [report,setReport] = useState(null);
  const [error,setError] = useState("");
  const [assistance,setAssistance] = useState(null);
  const [busy,setBusy] = useState(false);
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    requestReport(job.id,controller.signal)
      .then(result=>{ if (!controller.signal.aborted) setReport(result.report); })
      .catch(err=>{ if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  },[job.id,attempt]);

  useEffect(() => {
    const refresh = () => {
      active.current?.abort();
      setReport(null);
      setError("");
      setAssistance(null);
      setBusy(false);
      setAttempt(value=>value+1);
    };
    window.addEventListener("careersphere:profile-updated",refresh);
    window.addEventListener("focus",refresh);
    return () => {
      window.removeEventListener("careersphere:profile-updated",refresh);
      window.removeEventListener("focus",refresh);
    };
  },[]);

  async function assist() {
    setBusy(true);
    setError("");
    const {signal} = active.current;
    try {
      const result = await requestReport(job.id,signal,true);
      if (!signal.aborted) setAssistance(result);
    } catch (err) {
      if (!signal.aborted) setError(err.message);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return <dialog ref={node=>{ if (node && !node.open) node.showModal(); }} className={styles.preferenceDialog}
    aria-label="Job compatibility report" onCancel={onClose}>
    <h2>{job.title} compatibility</h2>
    {error && <p role="alert">{error}</p>}
    {!report && !error && <p role="status">Loading compatibility evidence…</p>}
    {!report && error && <button type="button" className={styles.secondaryBtn}
      onClick={()=>{setError("");setAttempt(value=>value+1);}}>Retry</button>}
    {report && <>
      <CompatibilityEvidence report={report} candidate />
      {[...report.evidence.preferred,...report.evidence.mandatory].some(item=>item.section==="technicalSkills" && !item.evidence) &&
        <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={()=>void assist()}>
          {busy ? "Checking transferable skills…" : "Explore transferable skills"}
        </button>}
      {assistance && <section aria-label="Transferability suggestions">
        <p>{assistance.method==="ai" ? "AI-assisted suggestions" : "Suggestions from matching rules"}. Confirm these with your own experience.</p>
        {assistance.suggestions.length ? <ul>{assistance.suggestions.map(({documented,required})=>
          <li key={documented+required}>{documented} may help with {required}</li>)}</ul> : <p>No related skills were found in your approved profile.</p>}
      </section>}
    </>}
    <button type="button" className={styles.secondaryBtn} onClick={onClose}>Close compatibility report</button>
  </dialog>;
}
