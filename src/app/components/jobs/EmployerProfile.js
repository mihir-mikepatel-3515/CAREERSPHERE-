"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

async function employerRequest(path,options) {
  const response = await fetch(path,{cache:"no-store",...options});
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to load employer information.");
  return data;
}

const submit = (path,body) => employerRequest(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const date = value => value ? new Date(value).toLocaleDateString() : "Unavailable";

function Logo({logo,name}) {
  const [failed,setFailed] = useState(false);
  return logo && !failed
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={logo} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" width="48" height="48"
        onError={()=>setFailed(true)} style={{objectFit:"contain"}} />
    : <span className="cs-secondary-button" aria-hidden="true">{name?.slice(0,1).toUpperCase()}</span>;
}

export default function EmployerProfile({id,job}) {
  const [details,setDetails] = useState(null);
  const [error,setError] = useState("");
  const [vacancies,setVacancies] = useState(null);
  const [analysis,setAnalysis] = useState(null);
  const [pending,setPending] = useState(false);
  const [reportStatus,setReportStatus] = useState("");
  const [reporting,setReporting] = useState(false);
  const [insightError,setInsightError] = useState("");
  useEffect(()=>{
    const controller = new AbortController();
    const options = {signal:controller.signal};
    async function load() {
      try {
        const data = await employerRequest("/api/jobs/employers?"+(job ? new URLSearchParams({jobId:job}) : new URLSearchParams({id})),options);
        if (controller.signal.aborted) return;
        setDetails(data);
        if (!data.employer.id || ["blocked","rejected"].includes(data.employer.status)) return;
        const params = new URLSearchParams({mode:"verified",employerId:data.employer.id,sort:"best-match"});
        try { const related = await employerRequest("/api/job-board?"+params,options); if (!controller.signal.aborted) setVacancies(related); }
        catch (issue) { if (!controller.signal.aborted) setVacancies({error:issue.message}); }
      } catch (issue) { if (!controller.signal.aborted) setError(issue.message); }
    }
    void load();
    return ()=>controller.abort();
  },[id,job]);

  if (error) return <div className="cs-page"><Link href="/candidate/jobs">Back to Job Finder</Link><p role="alert">{error}</p></div>;
  if (!details) return <div className="cs-page" role="status">Loading employer details…</div>;
  const {employer,activity,listing,warnings} = details;
  const {facts} = employer;

  async function analyze() {
    setPending(true);
    setInsightError("");
    try { setAnalysis(await submit("/api/jobs/employers",{id:employer.id,action:"analysis"})); }
    catch (issue) { setInsightError(issue.message); }
    finally { setPending(false); }
  }
  async function report(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const reason = String(fields.get("reason")).trim();
    setReporting(true);
    setReportStatus("");
    try {
      if (employer.id && fields.get("target")==="employer") {
        await submit("/api/jobs/employers",{id:employer.id,action:"report",reason,category:fields.get("category")});
      } else if (listing?.id) {
        await submit(`/api/jobs/${listing.id}/report`,{reason});
      }
      form.reset();
      setReportStatus("Report sent for review.");
    } catch (issue) { setReportStatus(issue.message); }
    finally { setReporting(false); }
  }
  const summary = [["Industry",facts.industry],["Company type",facts.type],["Company size",facts.size],
    ["Headquarters",facts.headquarters],["Founded",facts.founded],["Contact",facts.contact],
    ["Offices",facts.locations?.join(", ")],["Products and services",facts.products?.join(", ")],
    ["Technologies",facts.technologies?.join(", ")],["Employee benefits",facts.benefits?.join(", ")],
    ["Application process",facts.application]];
  return <div className="cs-page" style={{maxWidth:960,marginInline:"auto",overflowWrap:"anywhere"}}>
    <Link href="/candidate/jobs">Back to Job Finder</Link>
    <section className="cs-panel" aria-labelledby="employer-name">
      <div style={{display:"flex",gap:12,alignItems:"center"}}><Logo key={facts.logo || employer.name} logo={facts.logo} name={employer.name} />
        <div><h1 id="employer-name">{employer.name}</h1><p>Employer verification · {employer.status}</p></div></div>
      {employer.verifiedAt && <p>Last verified {date(employer.verifiedAt)} · <a href={employer.source} target="_blank" rel="noreferrer">Official evidence</a></p>}
      <h2>Verified company facts</h2>
      <p>{facts.description || "Verified company description unavailable."}</p>
      <dl style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:12}}>
        {summary.map(([label,value])=><div key={label}><dt><strong>{label}</strong></dt><dd style={{margin:0}}>{value || "Unavailable"}</dd></div>)}
      </dl>
      <nav aria-label="Official employer links" style={{display:"flex",flexWrap:"wrap",gap:12}}>
        {employer.website && <a href={employer.website} target="_blank" rel="noreferrer">Official website</a>}
        {facts.careers && <a href={facts.careers} target="_blank" rel="noreferrer">Careers page</a>}
        {facts.social?.map(url=><a key={url} href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace(/^www\./,"")}</a>)}
      </nav>
    </section>
    {warnings.length>0 && <section className="cs-panel" aria-labelledby="employer-safety"><h2 id="employer-safety">Application safety</h2>
      <ul>{warnings.map(warning=><li key={warning}>{warning}</li>)}</ul></section>}
    {listing && <section className="cs-panel"><h2>Vacancy evidence</h2><p>{listing.title} · {listing.source} · {listing.verification}</p>
      <p>Last verified {date(listing.verifiedAt)}</p>
      <p>Listed salary · {listing.salary || "Unavailable"}</p>
      <p>Visa sponsorship · {listing.sponsorship ? (listing.sponsorship==="offered" ? "Offered" : "Not offered") : "Unavailable"}</p>
      {listing.authorization?.length>0 && <p>Work authorization {listing.authorization.join(", ")}</p>}
      {listing.qualifications?.length>0 && <p>Requirements {listing.qualifications.join(", ")}</p>}
      {listing.sourceUrl && !["blocked","rejected"].includes(employer.status) && <a href={listing.sourceUrl} target="_blank" rel="noreferrer">Original publisher</a>}
      {listing.applyUrl && !warnings.length && <p><a href={listing.applyUrl} target="_blank" rel="noreferrer">Verified application instructions</a></p>}
    </section>}
    {activity && <section className="cs-panel"><h2>Hiring activity</h2>
      <p>{activity.recent} indexed verified postings in the last 90 days, including {activity.active} recently confirmed open. Based on the latest 100 indexed postings.</p>
      {activity.lastPosted && <p>Latest publication {date(activity.lastPosted)}</p>}
      <p>Job categories · {activity.categories.join(", ") || "Unavailable"}</p>
      <p>Workplace types · {activity.workplaces.join(", ") || "Unavailable"}</p>
    </section>}
    {employer.id && !["blocked","rejected"].includes(employer.status) && <section className="cs-panel"><h2>Suitable vacancies</h2>
      {!vacancies ? <p role="status">Checking the active career profile…</p> : vacancies.error ? <p role="alert">{vacancies.error}</p> :
        vacancies.total===0 ? <p>No verified openings match the active profile.</p> :
          <><p>{vacancies.total} eligible {vacancies.total===1 ? "opening" : "openings"}</p><ul>{vacancies.jobs.map(opening=><li key={opening.id}>
            <Link href={`/candidate/jobs/${opening.id}`}>{opening.title}</Link> · {opening.location} · {opening.matchScore}%
          </li>)}</ul></>}
    </section>}
    {employer.status==="verified" && <section className="cs-panel"><h2>Personalized preparation</h2>
      <button className="cs-secondary-button" disabled={pending} onClick={analyze}>{pending ? "Checking profile…" : "Analyze employer fit"}</button>
      {insightError && <p role="alert">{insightError}</p>}
      {analysis && <div><h3>Profile analysis</h3>
        <p>{analysis.summary}</p>
        <h3>{analysis.method==="ai" ? "AI-selected interview prompts" : "Evidence-based interview prompts"}</h3>
        <p>Documented matching skills · {analysis.matchingSkills.join(", ") || "None confirmed"}</p>
        <p>Related topics to explore · {analysis.skillsToExplore.join(", ") || "Unavailable"}</p>
        {analysis.transfers?.length>0 && <p>Potentially transferable skills · {analysis.transfers
          .map(({documented,target})=>`${documented} → ${target}`).join(", ")}</p>}
        <p>Documented roles · {analysis.experience.join(", ") || "Unavailable"}</p>
        <ul>{analysis.questions.map(question=><li key={question}>{question}</li>)}</ul></div>}
    </section>}
    {(employer.id || listing?.id) && <form className="cs-panel" onSubmit={report}>
      <h2>Report a concern</h2>
      <label>Report target <select name="target" defaultValue={employer.id ? "employer" : "job"}>
        {employer.id && <option value="employer">Report Employer</option>}{listing?.id && <option value="job">Report Job</option>}
      </select></label>{" "}
      <label>Category <select name="category"><option value="impersonation">Possible impersonation</option><option value="payment">Payment request</option>
        <option value="conflicting">Conflicting information</option><option value="other">Other</option></select></label>
      <p><label>What did you observe? <textarea name="reason" required maxLength={1000} rows={3} style={{width:"100%"}} /></label></p>
      <button className="cs-secondary-button" disabled={reporting}>{reporting ? "Sending…" : "Send report"}</button>
      {reportStatus && <p role="status">{reportStatus}</p>}
    </form>}
  </div>;
}
