"use client";

import { useEffect, useState } from "react";
import styles from "./AggregatedJobBoard.module.css";

const lists = {
  titles:"Preferred job titles", industries:"Preferred industries", locations:"Preferred locations",
  employment:"Employment types", authorization:"Work authorization", categories:"Preferred job categories",
  transitions:"Career transition interests",
};

export default function JobPreferences({ onSaved, onClose }) {
  const [form,setForm] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/jobs/preferences",{cache:"no-store",signal:controller.signal}).then(async res => {
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Preferences unavailable.");
      if (!controller.signal.aborted) setForm({...data, preferences:{...data.preferences,
        ...Object.fromEntries(Object.keys(lists).map(key => [key,data.preferences[key].join(", ")])),
      }});
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  },[]);
  const update = (key,value) => setForm(previous => ({...previous, preferences:{...previous.preferences,[key]:value}}));
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const preferences = {...form.preferences};
    for (const key of Object.keys(lists)) preferences[key] = preferences[key].split(",").map(value => value.trim()).filter(Boolean);
    try {
      const res = await fetch("/api/jobs/preferences",{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ profileId:form.profileId, preferences }),
      });
      if (!res.ok) throw Error((await res.json()).message || "Unable to save preferences.");
      onSaved?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <>
    <h2 id="job-preferences-title">Job preferences</h2>
    {error && <p role="alert">{error}</p>}
    {!form && !error && <p role="status">Loading preferences…</p>}
    {form && <form onSubmit={save} className={styles.preferenceForm}>
      <p>{form.profileName} · Enter multiple values separated by commas.</p>
      {Object.entries(lists).map(([key,label]) => <label key={key}>{label}
        <input value={form.preferences[key]} onChange={e => update(key,e.target.value)} />
      </label>)}
      <label>Preferred country <input value={form.preferences.country} onChange={e => update("country",e.target.value)} /></label>
      <label>Maximum commuting distance <select value={form.preferences.distance || ""} onChange={e => update("distance",Number(e.target.value)||undefined)}>
        <option value="">Preferred area</option>{[10,25,50,100].map(value => <option key={value} value={value}>{value} km</option>)}
      </select></label>
      <label>Workplace preference <select value={form.preferences.workplace} onChange={e => update("workplace",e.target.value)}>
        <option value="">Any workplace</option><option value="remote">Remote only</option><option value="hybrid">Hybrid</option><option value="on-site">On-site</option>
      </select></label>
      {Object.entries({minimumExperienceMonths:"Minimum listed experience in months",maximumExperienceMonths:"Maximum listed experience in months"}).map(([key,label]) =>
        <label key={key}>{label}<input type="number" min="0" max="720" step="1" value={form.preferences[key] ?? ""}
          onChange={event => update(key,event.target.value === "" ? undefined : Number(event.target.value))} /></label>)}
      <label>Expected annual salary <input type="number" min="1" value={form.preferences.salary || ""} onChange={e => update("salary",Number(e.target.value)||undefined)} /></label>
      <label>Currency <input pattern="[A-Z]{3}" maxLength={3} value={form.preferences.currency} onChange={e => update("currency",e.target.value.toUpperCase())} /></label>
      <label><input type="checkbox" checked={form.preferences.relocation} onChange={e => update("relocation",e.target.checked)} /> Willing to relocate</label>
      <button type="submit" className={styles.findBtn} disabled={busy}>Save preferences</button>
    </form>}
    {onClose && <button type="button" className={styles.secondaryBtn} onClick={onClose}>Close preferences</button>}
  </>;
}
