"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/apiClient";

const endpoint = "/api/admin/job-employers";
const actions = {edit:"Save evidence",approve:"Approve verification",refresh:"Reverify source",reject:"Reject",block:"Block employer",unblock:"Unblock employer"};
const textFields = {industry:"Industry",description:"Description",type:"Company type",size:"Company size",headquarters:"Headquarters",
  founded:"Founded year",contact:"Public contact",careers:"Careers URL",logo:"Official logo URL",application:"Application process"};
const listFields = {locations:"Office locations",products:"Products and services",technologies:"Technologies",benefits:"Benefits",social:"Official social URLs"};
const send = data=>adminApi(endpoint,{method:"POST",body:JSON.stringify(data)});

export default function AdminEmployersPage() {
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("");
  const [page,setPage] = useState(1);
  const [result,setResult] = useState({employers:[],total:0});
  const [selected,setSelected] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const load = useCallback(async signal=>{
    const response = await adminApi(endpoint+"?"+new URLSearchParams({q:query,status:filter,page:String(page)}),{signal});
    if (!signal?.aborted) setResult(response);
  },[query,filter,page]);
  useEffect(()=>{
    const controller = new AbortController();
    const timer = setTimeout(()=>{void load(controller.signal).catch(issue=>{if (!controller.signal.aborted) setError(issue.message);});},180);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[load]);

  async function select(id) {
    setError("");
    try { setSelected(await adminApi(endpoint+"?"+new URLSearchParams({id}))); }
    catch (issue) { setError(issue.message); }
  }
  async function run(task) {
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const response = await send(task);
      await load();
      await select(response.employer?.id || response.employerId);
      setMessage(response.outcome ? `Recheck outcome · ${response.outcome}` : "Employer review saved.");
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  function create(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    void run({...values,board_key:values.board_key || null,action:"create"});
  }
  function edit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const {id,revision} = selected.employer;
    const action = event.nativeEvent.submitter?.value || "edit";
    const task = {id,revision,action,note:values.note};
    if (action==="edit" || action==="approve") {
      task.source_url=values.source_url;
      task.board_key=values.board_key || null;
      task.facts=Object.fromEntries([
        ...Object.keys(textFields).flatMap(key=>values[key]?.trim() ? [[key,values[key].trim()]] : []),
        ...Object.keys(listFields).flatMap(key=>values[key]?.trim() ? [[key,values[key].split("\n").map(line=>line.trim()).filter(Boolean)]] : []),
      ]);
    }
    void run(task);
  }
  return <div>
    <div className="cs-admin-page-head"><div><h1>Employer Management</h1><p>Review company evidence and investigate candidate reports.</p></div>
      <Link className="cs-admin-btn-secondary" href="/admin/jobs">Back to Jobs</Link></div>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <div className="cs-admin-card">
      <label>Search employers <input value={query} onChange={event=>{setQuery(event.target.value);setPage(1);}} /></label>{" "}
      <label>Employer status <select value={filter} onChange={event=>{setFilter(event.target.value);setPage(1);}}>
        <option value="">All employers</option>{["verified","pending","reported","blocked","rejected","duplicates"].map(value=><option key={value}>{value}</option>)}
      </select></label>
      <div className="cs-admin-table-wrap"><table className="cs-admin-table"><thead><tr><th>Employer</th><th>Status</th><th>Verified</th></tr></thead>
        <tbody>{result.employers.map(item=><tr key={item.id}>
          <td><button type="button" className="cs-admin-btn-secondary" onClick={()=>select(item.id)}>{item.name}</button></td>
          <td>{item.status}</td><td>{item.verified_at ? new Date(item.verified_at).toLocaleDateString() : "Unavailable"}</td>
        </tr>)}</tbody></table></div>
      {result.employers.length===0 && <p>No matching employers.</p>}
      <nav aria-label="Employer pages"><button className="cs-admin-btn-secondary" disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button>{" "}
        <span>Page {page}</span>{" "}<button className="cs-admin-btn-secondary" disabled={page*25>=result.total} onClick={()=>setPage(page+1)}>Next</button></nav>
    </div>
    <details className="cs-admin-card"><summary>Add employer</summary>
      <form onSubmit={create}><h2>Register an employer</h2>
        <p><label>Company name <input name="name" required maxLength={150} /></label></p>
        <p><label>Official website <input name="website" type="url" required /></label></p>
        <p><label>Evidence URL <input name="source_url" type="url" required /></label></p>
        <p><label>Configured board key <input name="board_key" placeholder="greenhouse:company" /></label></p>
        <p><label>Registration note <textarea name="note" required minLength={4} maxLength={700} /></label></p>
        <button disabled={busy} className="cs-admin-btn">Register employer</button>
      </form></details>
    {selected && <section className="cs-admin-card" aria-label="Employer review" key={selected.employer.id}>
      <h2>{selected.employer.name} · {selected.employer.status}</h2>
      <p>{selected.employer.website}</p>
      <form onSubmit={edit} key={selected.employer.revision}>
        <p><label>Official evidence URL <input type="url" name="source_url" defaultValue={selected.employer.source_url} required /></label></p>
        <p><label>Employer board key <input name="board_key" defaultValue={selected.employer.board_key || ""} /></label></p>
        <details><summary>Company facts</summary>
          {Object.entries(textFields).map(([name,label])=><p key={name}><label>{label} <textarea name={name} defaultValue={selected.employer.facts[name] || ""} rows={name==="description" ? 3 : 1} /></label></p>)}
          {Object.entries(listFields).map(([name,label])=><p key={name}><label>{label} (one per line) <textarea name={name} defaultValue={selected.employer.facts[name]?.join("\n") || ""} rows={2} /></label></p>)}
        </details>
        <p><label>Investigation note <textarea name="note" required minLength={4} maxLength={700} /></label></p>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          {(selected.employer.status==="blocked" ? ["unblock"] : ["edit","approve","refresh","reject","block"]).map(action=>
            <button key={action} value={action} className="cs-admin-btn-secondary" disabled={busy}>{actions[action]}</button>)}
        </div>
      </form>
      {selected.employer.status==="verified" && <form onSubmit={event=>{
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void run({action:"link-vacancy",id:selected.employer.id,revision:selected.employer.revision,
          jobId:fields.get("jobId"),note:fields.get("note")});
      }}><h3>Associate verified vacancy</h3>
        <p><label>Verified vacancy ID <input name="jobId" required /></label></p>
        <p><label>Association evidence <input name="note" required minLength={4} maxLength={700} /></label></p>
        <button className="cs-admin-btn-secondary" disabled={busy}>Link vacancy</button>
      </form>}
      <h3>Open employer reports</h3>
      {selected.reports.length===0 && <p>No open reports.</p>}
      {selected.reports.map(report=><form key={report.id} onSubmit={event=>{
        event.preventDefault();
        void run({action:"report",id:report.id,disposition:event.nativeEvent.submitter.value,note:new FormData(event.currentTarget).get("note")});
      }}><p>{report.category} · {report.reason}</p>
        <label>Resolution note <input name="note" required minLength={4} maxLength={700} /></label>{" "}
        <button className="cs-admin-btn-secondary" value="resolved" disabled={busy}>Resolve</button>{" "}
        <button className="cs-admin-btn-secondary" value="dismissed" disabled={busy}>Dismiss</button>
      </form>)}
      <h3>Verification history</h3>
      <ul>{selected.history.map(event=><li key={event.id}>{new Date(event.created_at).toLocaleString()} · {event.action} · {event.note}</li>)}</ul>
    </section>}
  </div>;
}
