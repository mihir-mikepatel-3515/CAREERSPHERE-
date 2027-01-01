"use client";

import { Suspense, useMemo, useState, useEffect, useEffectEvent, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import JobCvStart, { generateJobCv } from "./JobCv";
import JobReturn from "../components/jobs/JobReturn";
import { useSearchParams } from "next/navigation";
import { softDeleteMasterProfileRecord } from "@/lib/masterProfileSchema";
import { checkpoint, restoreVersion } from "@/lib/resumeHistory.mjs";
import { applyResumeImprovements } from "@/lib/resumeImprovement.mjs";
import { getProfileData, saveProfileData } from "@/lib/profileManager";
import { saveApplication, getApplications } from "@/lib/storage";
import { completedCount } from "@/lib/jobs/completion.mjs";
import { getCurrentMember } from "@/lib/memberAuth";
import { accountPhoto, documentPhoto, watchAccountPhoto } from "@/lib/documentPhoto";
import { getResumeTemplateMeta } from "@/data/resumeTemplates";
import { saveProfilePhoto } from "@/lib/profilePhotoStorage";
import {
  getResumeCollection,
  saveResumeCollection,
  createResumeId,
} from "@/services/resumeService";
import { readCachedJobFromSession } from "@/lib/sanitizeText";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import {
  steps,
  groups,
  documentProfile,
  tailorDocument,
  applyDocumentChanges,
  resumeDraftCustomization,
  forPrint,
  compare,
} from "./document.mjs";
import { Gallery } from "./Gallery";
import { designs } from "./galleryData";
import s from "./Focus.module.css";

import DashboardChat, { ReviewContext } from "./DashboardChat";
import AIProviderSelector from "../components/ai/AIProviderSelector";
import LivePreview, { ProfileSummary } from "./LivePreview";
import { NextStep, Strength } from "./Guidance";
import { profileProgress } from "@/lib/profileProgress.mjs";
import DocumentJobs from "./DocumentJobs";
import DownloadPdf from "./DownloadPdf";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";
import StudioPaper from "./StudioPaper";
import StudioTools, { Writer } from "./StudioTools";
import DashboardPhoto from "./DashboardPhoto";
import ResumePhotoManager from "./ResumePhotoManager";
import ResumeImprovement from "./ResumeImprovement";
import Paper from "../components/resume/ResumeDocumentView";

const archives = {
  resume: dynamic(() => import("../candidate/resume/ResumeClientPage")),
  cv: dynamic(() => import("../candidate/cv/CvClientPage")),
  profile: dynamic(() => import("../candidate/profile/ProfilePageClient")),
};
const readable = (k) =>
  k
    .replace(/[A-Z]/g, (c) => " " + c.toLowerCase())
    .replace(/^./, (c) => c.toUpperCase());
const skills = (p) =>
  p.technicalSkills
    .map((x) => (typeof x === "string" ? x : x.skillName))
    .join(", ");
function Fields({ section, profile, change, studio }) {
  const [name, ...keys] = groups[section];
  const rows = profile[section];
  function replace(i, update) {
    change({
      [section]: rows.map((x, n) => (n === i ? { ...x, ...update } : x)),
    });
  }
  return (
    <section className={s.box}>
      <strong>{name}</strong>
      {rows.map((item, i) => (
        <fieldset data-record={i} className={s.fields} key={item.id || i}>
          <legend>
            {name} {i + 1}
          </legend>
          {studio && <div className={s.row}>
            {[-1,1].map(delta=><button key={delta} disabled={!rows[i+delta]} onClick={()=>{
              const next=rows.slice();next.splice(i,1);next.splice(i+delta,0,item);change({[section]:next});
            }}>{delta<0?"Move up":"Move down"}</button>)}
          </div>}
          {keys.map((key) => {
            const label =
              section === "education" && key === "endDate"
                ? "Graduation year"
                : key === "grade"
                  ? "Grade or CGPA"
                  : key === "isCurrent"
                    ? "Currently working here"
                    : readable(key);
            if (key === "isCurrent")
              return (
                <label key={key} className={s.check}>
                  <input
                    type="checkbox"
                    checked={!!item[key]}
                    onChange={(e) =>
                      replace(i, { isCurrent: e.target.checked })
                    }
                  />
                  {label}
                </label>
              );
            if (key === "endDate" && item.isCurrent) return null;
            const long = [
              "responsibilities",
              "achievements",
              "description",
              "content",
              "details",
            ].includes(key);
            const Control = long ? "textarea" : "input";
            return (
              <label key={key} className={long ? s.wide : undefined}>
                {label}
                <Control
                  value={item[key] ?? ""}
                  onChange={(e) => replace(i, { [key]: e.target.value })}
                />
              </label>
            );
          })}
          {studio && ["projects","workExperience","customResumeSections"].includes(section)&&(()=>{
            const field=section==="projects"?"description":section==="workExperience"?"responsibilities":"content";
            return <Writer profile={profile} value={item[field]} task={item.sectionTitle==="Career objective"?"Write a career objective":"Improve wording"} apply={v=>replace(i,{[field]:v})}/>;
          })()}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Remove this entry?"))
                change({ [section]: rows.filter((_, n) => n !== i) });
            }}
          >
            Remove entry
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() =>
          change({ [section]: [...rows, { id: crypto.randomUUID() }] })
        }
      >
        + Add {name.toLowerCase()}
      </button>
    </section>
  );
}

function ProfileUpdate({ apply }) {
  const dialog = useRef(null);
  const review = useState([]);
  const conversation = useState([]);
  const [opened, setOpened] = useState(false);
  const [expanded, setExpanded] = useState(false);
  return <>
    <button onClick={() => { setOpened(true); dialog.current.showModal(); }}>Update from chat</button>
    <dialog ref={dialog} closedby="any" className={s.gate + " " + (expanded ? s.expanded : s.updateDialog)}
      aria-label="Profile update" onClose={() => setExpanded(false)}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className={s.row} style={{ paddingRight: 40 }}>
        <button type="button" onClick={() => setExpanded(!expanded)}>{expanded ? "Restore" : "Maximize"}</button>
      </div>
      <button type="button" className={s.dialogCloseBtn} aria-label="Close" title="Close" onClick={() => dialog.current.close()}>×</button>
      <h2>Update Your Academic Background and Professional Information</h2>
      <p>Approved changes update your Master Profile and this document.</p>
      {opened && <ReviewContext.Provider value={[...review, ...conversation]}>
        <DashboardChat embedded returning onProfileUpdated={apply} />
      </ReviewContext.Provider>}
    </dialog>
  </>;
}

function ImportText({ start }) {
  const [text, setText] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return window.localStorage.getItem("careersphere-import-text-draft") || ""; } catch { return ""; }
  });
  useEffect(() => {
    try {
      if (text) window.localStorage.setItem("careersphere-import-text-draft", text);
      else window.localStorage.removeItem("careersphere-import-text-draft");
    } catch {}
  }, [text]);
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  async function analyze() {
    setBusy(true);
    setStatus("");
    setDraft(null);
    ref.current = new AbortController();
    try {
      const res = await fetch("/api/profile/extract", {
        method: "POST",
        signal: ref.current.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text, source: "AI_TEXT" }),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.message);
      const p = documentProfile();
      for (const { path, proposedValue: value, action } of result.proposals) {
        if (action !== "ADD") continue;
        if (path.startsWith("personalInfo."))
          p.personalInfo[path.slice(13)] = value;
        else if (Array.isArray(p[path])) p[path].push(value);
        else if (["professionalHeadline", "professionalSummary"].includes(path))
          p[path] = value;
      }
      const usable = result.proposals.filter(
        (x) =>
          x.action === "ADD" &&
          ![
            "softSkills",
            "careerGapsTransitions",
            "careerPreferences",
            "references",
            "supportingDocuments",
          ].includes(x.path),
      );
      if (!usable.length)
        throw Error(
          "No clear matches. Try Name, Skills and Summary on separate lines.",
        );
      setDraft(p);
      setStatus(
        result.provider === "rules"
          ? "Local rules only · No AI"
          : "On-device suggestions",
      );
    } catch (e) {
      setStatus(e.name === "AbortError" ? "Cancelled" : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={s.box}>
      <summary>Import existing resume text</summary>
      <label>
        Paste your details for local analysis
        <textarea
          disabled={busy}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDraft(null);
          }}
        />
      </label>
      {busy ? (
        <button onClick={() => ref.current.abort()}>Cancel analysis</button>
      ) : (
        <button disabled={!text.trim()} onClick={analyze}>
          Analyze text
        </button>
      )}
      <p role="status">{status}</p>
      {draft && (
        <button onClick={() => start(draft)}>Review in a new draft →</button>
      )}
    </details>
  );
}

function Summary({ p, change, targetRole }) {
  const [provider, setProvider] = useState({});
  const [undo,remember]=useState(null);
  const [suggest, setSuggest] = useState("");
  const [original,setOriginal]=useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef(null);
  async function help() {
    setOriginal(p.professionalSummary);
    controller.current = new AbortController();
    setBusy(true);
    setSuggest("");
    try {
      const res = await fetch("/api/resume/assist", {
        method: "POST",
        signal: controller.current.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: p.professionalSummary,
          targetRole,
          ...provider,
          headline: p.professionalHeadline,
          skills: p.technicalSkills.map((x) => x.skillName),
          experience: p.workExperience.map((x) => ({
            title: x.jobTitle,
            company: x.company,
            details: x.responsibilities,
          })),
        }),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      setMessage(
        (result.provider === "rules"
          ? "Local template · No AI"
          : "AI draft") + " · Verify each detail before using.",
      );
      setSuggest(result.suggestion);
    } catch (e) {
      setMessage(e.name === "AbortError" ? "Cancelled" : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.box}>
      <label>
        Professional summary
        <textarea
          value={p.professionalSummary}
          onChange={(e) => change({ professionalSummary: e.target.value })}
        />
      </label>
      <details>
        <summary>AI writing settings</summary>
        {undo&&undo.after===p.professionalSummary&&<button onClick={()=>{change({professionalSummary:undo.before});remember(null)}}>Undo</button>}
        <AIProviderSelector onChange={setProvider} disabled={busy} freeTierOnly />
      </details>
      <button onClick={() => (busy ? controller.current.abort() : help())}>
        {busy ? "Cancel suggestion" : "Draft summary with AI"}
      </button>
      <p role="status">{message}</p>
      {suggest && (
        <>
          <label>
            Review suggestion
            <textarea
              value={suggest}
              onChange={(e) => setSuggest(e.target.value)}
            />
          </label>
          {original!==p.professionalSummary&&<small>Your text changed. Retry with the latest version.</small>}
          <button onClick={() => setSuggest("")}>Keep Original</button>
          <button
            disabled={original!==p.professionalSummary}
            onClick={() => {
              remember({before:p.professionalSummary,after:suggest});
              change({ professionalSummary: suggest });
              setSuggest("");
            }}
          >
            Apply Improved Text
          </button>
        </>
      )}
    </section>
  );
}

function hasMeaningfulProfile(profile) {
  if (!profile) return false;
  const info = profile.personalInfo || {};
  return Boolean(
    String(profile.professionalHeadline || "").trim() ||
    String(profile.professionalSummary || "").trim() ||
    String(info.mobile || "").trim() ||
    String(info.city || "").trim() ||
    (Array.isArray(profile.workExperience) && profile.workExperience.length > 0) ||
    (Array.isArray(profile.education) && profile.education.length > 0) ||
    (Array.isArray(profile.technicalSkills) && profile.technicalSkills.length > 0) ||
    (Array.isArray(profile.projects) && profile.projects.length > 0)
  );
}

function Editor({ kind, params }) {
  const reusable = kind === "profile";
  const [docKind, setDocKind] = useState(() =>
    reusable ? "profile" : "resume"
  );
  const academic = docKind === "cv";
  const label = academic ? "CV" : reusable ? "Profile" : "Resume";
  const [generating, setGenerating] = useState("");
  const [draftDoc, setDoc] = useState(null);
  const [resumeImprovementUndo, setResumeImprovementUndo] = useState(null);
  const doc = useMemo(() => {
    if (reusable || !draftDoc?.snapshot) return draftDoc;
    const snapshot = draftDoc.snapshot;
    const ref = draftDoc.customization?.photoSource === "custom"
      ? snapshot.personalInfo?.profilePhoto : accountPhoto(getProfileData());
    return { ...draftDoc, customization: resumeDraftCustomization(draftDoc.customization), snapshot: { ...snapshot, personalInfo: {
      ...snapshot.personalInfo, profilePhoto: documentPhoto(ref),
    } } };
  }, [draftDoc, reusable]);
  const [uploading, setUploading] = useState(false);
  const [panel,setPanel]=useState(params.get("review")==="ats"?"ATS Check":"");
  const [step, setStep] = useState(() => {
    if (!reusable) return 0;
    const section = params.get("section");
    return section==="languages" ? 6 : Math.max(0,["personalInfo","professionalSummary","workExperience",
      "education","technicalSkills","projects","certifications"].indexOf(section));
  });
  const [mode, setMode] = useState("loading");
  const [template, setTemplate] = useState("");
  const [status, setStatus] = useState("");
  const [job, setJob] = useState(null);
  const [target, setTarget] = useState("");
  const [width, setWidth] = useState(794);
  const previewDialog = useRef(null);
  const fields = useRef(null);
  const owner = useRef(null);
  const last = useRef(null);
  const saveInitial = useEffectEvent(next=>save(next));
  const [skillText, setSkillText] = useState("");
  useEffect(() => {
    const resize = () =>
      setWidth(
        Math.min(
          794,
          window.innerWidth - (window.innerWidth >= 768 ? 305 : 42),
        ),
      );
    window.addEventListener("resize", resize);
    let cancelled=false;
    queueMicrotask(() => {
      if(cancelled)return;
      resize();
      owner.current = getCurrentMember()?.id;
      if (!owner.current) {
        setMode("error");
        return;
      }
      const id = params.get("id");
      const saved =
        id && getResumeCollection().resumes.find((x) => x.id === id);
      const effectiveKind =
        saved?.kind === "cv" || saved?.resumeFormat === "academic-cv"
          ? "cv"
          : params.get("kind") === "cv"
            ? "cv"
            : kind;
      if (!reusable) setDocKind(effectiveKind);
      const selected = designs.find(
        (t) =>
          t.id === params.get("template") &&
          (reusable || t.type === effectiveKind || t.type === "resume" || t.type === "cv"),
      );
      if (saved?.generation && params.get("jobId") && saved.jobTarget?.jobId !== params.get("jobId")) {
        setMode("error");
        return;
      }
      const listing = saved?.generation ? saved.jobTarget : readCachedJobFromSession(params.get("jobId") || saved?.jobTarget?.jobId);
      setJob(listing || saved?.jobTarget || null);
      setTarget(saved?.targetText ?? (listing?.description || saved?.jobTarget?.description || ""));
      if (id && !saved) {
        setMode("error");
        return;
      }
      if (reusable || saved) {
        const profile = reusable
          ? getProfileData()
          : saved.snapshot || getProfileData();
        if (reusable && !profile.personalInfo.fullName) {
          profile.personalInfo = {...profile.personalInfo,fullName:getCurrentMember()?.name || ""};
        }
        setSkillText(skills(profile));
        setTemplate(saved?.selectedTemplate || "");
        setDoc({ ...saved, snapshot: profile });
        setMode(reusable ? "edit" : saved.generation && !saved.selectedTemplate ? "gallery" : !saved.snapshot ? "legacy" : params.get("print") === "1" ? "preview" : "edit");
        last.current = reusable ? profile.updatedAt : saved?.updatedAt;
      } else {
        if(params.get("review")==="ats"){
          const existing=getResumeCollection().resumes.find(x=>x.snapshot);
          if(existing){
            setTemplate(existing.selectedTemplate);
            setDoc(existing);
            setDocKind(existing.kind||"resume");
            setTarget(listing?.description||existing.targetText||existing.jobTarget?.description||"");
            setSkillText(skills(existing.snapshot));
            last.current=existing.updatedAt;
            setMode("edit");
            return;
          }
        }
        const chosenTemplate = selected?.id || "";
        setTemplate(chosenTemplate);
        const existingProfile = getProfileData();
        if (chosenTemplate && hasMeaningfulProfile(existingProfile)) {
          const draft = documentProfile(existingProfile, effectiveKind==="cv" || chosenTemplate==="research");
          const snapshot = listing ? tailorDocument(draft, listing) : draft;
          setSkillText(skills(snapshot));
          const createdId = createResumeId();
          const newDoc = {
            kind: effectiveKind,
            id: createdId,
            title: listing?.title || (effectiveKind==="cv"?"My CV":"My Resume"),
            jobTarget: null,
            selectedTemplate: chosenTemplate,
            snapshot,
            createdAt: new Date().toISOString(),
            customization: {studio:true,...(/^#[0-9a-f]{6}$/i.test(params.get('accent'))?{accentColor:params.get('accent')}:{})},
            status: "DRAFT",
          };
          if(listing)newDoc.jobTarget={id:listing.id,jobId:listing.id,title:listing.title,company:listing.company,description:listing.description};
          if(!saveInitial(newDoc))return setMode("error");
          const location=new URL(window.location.href);
          location.searchParams.set("id",createdId);
          location.searchParams.delete("template");
          window.history.replaceState(null,"",location);
          setMode("edit");
        } else {
          setMode(chosenTemplate ? "start" : "gallery");
        }
      }
    });
    const unsubscribe = reusable ? null : watchAccountPhoto(getCurrentMember()?.id, () => {
      setDoc(previous => previous && previous.customization?.photoSource !== "custom"
        && previous.customization?.showPhoto !== false ? {...previous} : previous);
    });
    return () => {cancelled=true;unsubscribe?.();window.removeEventListener("resize", resize)};
  }, [params, reusable, kind]);

  useEffect(() => {
    if (!reusable) return;
    function announceConflict() {
      setStatus("Profile changed in another session. Your edits are on this device.");
    }
    window.addEventListener("careersphere-profile-conflict", announceConflict);
    return () => window.removeEventListener("careersphere-profile-conflict", announceConflict);
  }, [reusable]);

  function save(next, forceCheckpoint = false) {
    if (!owner.current || owner.current !== getCurrentMember()?.id) {
      setStatus("Session changed. Sign in again.");
      return;
    }
    if (reusable) {
      const current = getProfileData();
      if (last.current && current.updatedAt !== last.current) {
        setStatus("Profile changed in another tab. Reopen before editing.");
        return;
      }
      const result = saveProfileData(next.snapshot);
      if (result.success) {
        last.current = result.profile.updatedAt;
        setDoc(next);
      }
      if (!result.success) {
        setStatus("Profile could not be saved");
        return false;
      }
      const editVersion = last.current;
      setStatus("Syncing profile…");
      confirmDocumentSave(owner.current, "profile").then(synced => {
        if (last.current !== editVersion) return;
        setStatus(currentStatus => currentStatus.startsWith("Profile changed in another session")
          ? currentStatus : synced ? "Profile saved" : "Profile saved on this device. Reconnect to sync.");
      });
      return true;
    }
    const collection = getResumeCollection();
    const previous = collection.resumes.find((x) => x.id === next.id);
    if (last.current && previous?.updatedAt !== last.current) {
      setStatus("This draft changed elsewhere. Reopen it before editing.");
      return;
    }
    const now = new Date(Math.max(Date.now(),(Date.parse(previous?.updatedAt)||0)+1)).toISOString();
    const data = checkpoint(previous, next, now, forceCheckpoint);
    const resumes = previous
      ? collection.resumes.map((x) => (x.id === next.id ? data : x))
      : [data, ...collection.resumes];
    // Keep below the user-data endpoint limit without ever truncating current content.
    const payload = { ...collection, activeResumeId: next.id, resumes };
    while (data.history.length && JSON.stringify(payload).length > 1024*1024-512) {
      data.history = data.history.slice(0,-1);
    }
    if (
      !saveResumeCollection(payload)
    ) {
      setStatus("Unable to save. Check browser storage.");
      return;
    }
    setDoc(data);
    if (!previous && job?.id) {
      saveApplication({
        jobId: job.id, jobTitle: job.title, company: job.company,
        source: job.sourceName || job.source, location: job.location,
        resumeId: next.id, documentType: academic ? "CV" : "Resume",
        status: "Documents prepared",
      });
    }
    last.current = now;
    setStatus("Saving…");
    confirmDocumentSave(owner.current).then(ok => {
      if (last.current === now) setStatus(ok ? "Saved" : "Saved locally. Reconnect to sync.");
    });
    return true;
  }
  function start(source, overrideTemplate = "", overrideKind = "",accent) {
    const activeKind = overrideKind || docKind;
    const isAcademic = activeKind === "cv";
    const draft = documentProfile(source, isAcademic || overrideTemplate==="research");
    const snapshot = job && source ? tailorDocument(draft, job) : draft;
    setSkillText(skills(snapshot));
    const id = createResumeId();
    const created = save({
      kind: activeKind,
      id,
      title: job?.title || "My " + (isAcademic ? "CV" : "Resume"),
      jobTarget: job ? { id: job.id, jobId: job.id, title: job.title, company: job.company, description: job.description, sourceUrl: job.sourceUrl, applyUrl: job.applyUrl } : null,
      selectedTemplate: overrideTemplate || template,
      snapshot,
      createdAt: new Date().toISOString(),
      customization: {studio:true,...(accent?{accentColor:accent}:{})},
      status: "DRAFT",
    });
    if (!created) return;
    const url = new URL(window.location.href);
    url.searchParams.set("id", id);
    url.searchParams.delete("template");
    window.history.replaceState(null, "", url);
    setMode("edit");
  }
  async function regenerate() {
    if (generating || !window.confirm("Replace this CV’s text and section order with a new AI draft from your approved Master Profile? Your manual edits will be replaced.")) return;
    setGenerating("Loading your approved Master Profile…");
    try {
      const result = await generateJobCv(owner.current,doc.jobTarget,setGenerating);
      if(doc.customization.photoSource==="custom")result.snapshot.personalInfo.profilePhoto=doc.snapshot.personalInfo.profilePhoto;
      if(save({...doc,snapshot:result.snapshot,generation:result.generation,customization:{...doc.customization,order:result.order}})){
        setSkillText(skills(result.snapshot));
        move(0);
      }
    } catch(error) { setStatus(error.message); }
    finally { setGenerating(""); }
  }
  const context = doc?.generation && <div className={s.row}>
    <strong>{doc.jobTarget.title} · {doc.jobTarget.company}</strong>
    <span>AI-tailored CV · {doc.generation.provider}</span>
    {doc.generation.evidence && <details><summary>Review original sources</summary>
      <p>Summary sources · {doc.generation.evidence.summary.join(" · ")}</p>
      {doc.generation.evidence.edits.map(item=><div key={item.key}>
        <p><strong>Approved</strong> {item.original}</p><p><strong>{item.selected ? "Selected from approved text" : "Generated"}</strong> {item.rewrite}</p>
      </div>)}
    </details>}
    <Link href="/candidate/jobs">Back to Job Finder</Link>
    {mode==="edit" && <button type="button" onClick={regenerate}>Regenerate CV</button>}
  </div>;
  const p = doc?.snapshot;
  const photoEnabled = getResumeTemplateMeta(template).supportsPhoto;
  function setPhoto(profilePhoto, photoSource, showPhoto) {
    save({ ...doc, snapshot: { ...p, personalInfo: { ...p.personalInfo, profilePhoto } },
      customization: { ...doc.customization, studio:true, photoSource, showPhoto } });
  }
  function change(patch) {
    let snapshot = p;
    if (reusable) {
      for (const [key, next] of Object.entries(patch)) {
        if (!Array.isArray(next) || next.length >= p[key].length) continue;
        for (const row of p[key]) {
          if (row.id && !next.some((x) => x.id === row.id))
            snapshot = softDeleteMasterProfileRecord(snapshot, key, row.id);
        }
      }
    }
    let customization=doc.customization;
    if(!reusable&&patch.customResumeSections&&patch.customResumeSections.length!==p.customResumeSections.length+1){
      const remap=k=>{
        if(!k.startsWith("custom:"))return k;
        const item=p.customResumeSections[Number(k.split(":")[1])];
        const i=patch.customResumeSections.findIndex(x=>x===item||(x.id&&x.id===item?.id));
        return i<0?null:"custom:"+i;
      };
      customization={...customization};
      for(const key of ["order","hidden"])if(customization[key])customization[key]=customization[key].map(remap).filter(Boolean);
      for(const key of ["titles","columns"])if(customization[key])customization[key]=Object.fromEntries(Object.entries(customization[key]).map(([k,v])=>[remap(k),v]).filter(([k])=>k));
    }
    save({ ...doc, customization,snapshot: { ...snapshot, ...patch } });
  }
  const record = (key) => (
    <Fields studio={!reusable} key={key} section={key} profile={p} change={change} />
  );
  const warning =
    p &&
    [
      p.personalInfo.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.personalInfo.email) &&
        "Check the email address.",
      p.personalInfo.mobile &&
        !/^\+?[\d ()-]{6,24}$/.test(p.personalInfo.mobile) &&
        "Check your phone number.",
      Object.values(p.socialLinks || {}).some(
        (link) => link && !getSafeHttpUrl(link),
      ) && "Include https:// in professional links.",
    ]
      .filter(Boolean)
      .join(" ");
  const letterHref = "/candidate/cover-letters?" + new URLSearchParams({
    ...(doc?.id ? {resumeId: doc.id} : {}),
    ...(job?.id ? {jobId: job.id} : {}),
  });
  const employer =
    getSafeHttpUrl(job?.applyUrl) || getSafeHttpUrl(job?.sourceUrl);
  if (generating) return <p className={s.wrap} role="status">{generating}</p>;
  if (mode === "loading") return <div className={s.wrap}>Opening editor…</div>;
  if (mode === "error")
    return (
      <div className={s.wrap}>
        Draft unavailable in this session.
        <Link href="/candidate/documents">My Documents</Link>
      </div>
    );
  if (mode === "gallery")
    return (
      <div className={`${s.wrap} ${s.builderPage}`}>
        <header className={s.builderHeader}>
          <h1>{reusable ? "Master Profile" : academic ? "CV Builder" : "Resume Builder"}</h1>
          {context || (job?.id && <JobReturn className={s.line} id={job.id} />)}
          <p>Choose a template for your {academic ? "CV" : "resume"}.</p>
        </header>
        {doc?.selectedTemplate && (
          <div className={s.filterStack}>
            <button type="button" className={s.line} onClick={() => setMode("edit")}>
              Back to editing
            </button>
          </div>
        )}
        <Gallery
          type="resume"
          order={doc?.generation ? doc.customization?.order : undefined}
          profile={p && doc.customization?.showPhoto === false ? {...p,personalInfo:{...p.personalInfo,profilePhoto:""}} : p||getProfileData()} selected={template}
          choose={(id,accent) => {
            const chosenDesign = designs.find((d) => d.id === id);
            const nextKind = doc?.kind || (chosenDesign?.type === "cv" ? "cv" : docKind);
            setDocKind(nextKind);
            setTemplate(id);
            if (doc) {
              if (!save({ ...doc, kind: nextKind, selectedTemplate: id,customization:{...doc.customization,studio:true,
                accentColor:accent||chosenDesign.defaultAccent} })) return;
              setMode("edit");
            } else {
              const existingProfile = getProfileData();
              if (hasMeaningfulProfile(existingProfile)) {
                start(existingProfile, id, nextKind,accent);
              } else {
                setMode("start");
              }
            }
          }}
        />
      </div>
    );
  if (mode === "start") {
    const existingProfile = getProfileData();
    const hasProfile = hasMeaningfulProfile(existingProfile);
    return (
      <div className={s.wrap}>
        <h1>Start your {label}</h1>
        <div className={s.row}>
          {hasProfile ? (
            <button className={s.primary} onClick={() => start(existingProfile)}>
              Continue with Master Profile →
            </button>
          ) : (
            <>
              <Link className={s.primary} href="/candidate/profile">
                Complete Master Profile →
              </Link>
              <button onClick={() => start()}>
                Start from scratch
              </button>
            </>
          )}
          <button onClick={() => setMode("gallery")}>Change template</button>
        </div>
        <p>Your approved Master Profile automatically populates your {label} sections. You can customize every detail before downloading.</p>
        {status && <p role="status">{status}</p>}
        <ImportText start={start} />
      </div>
    );
  }
  if (mode === "preview" || mode === "legacy") {
    const paper = mode!=="legacy"&&doc.customization?.studio?<StudioPaper template={template} profile={p} customization={doc.customization} onEdit={() => {}}/>:(
      <Paper
        template={template}
        profile={mode === "legacy" ? p : forPrint(p, template)}
        customization={doc.customization}
        useDraftSummary={mode !== "legacy"}
      />
    );
    return (
      <>
        <div className={s.wrap}>
          <h1>{doc.title}</h1>
          <div className={s.row}>
            {mode === "legacy" ? (
              <button
                onClick={() => {
                  last.current = null;
                  start(p);
                }}
              >
                Edit a new copy
              </button>
            ) : (
              <button onClick={() => setMode("edit")}>Back to editing</button>
            )}
            <button
              className={s.primary}
              onClick={async () => {
                await document.fonts.ready;
                await Promise.all(Array.from(document.querySelectorAll(".folio img"), image => image.decode().catch(() => null)));
                window.print();
              }}
            >
              Print
            </button>
            <button onClick={() => previewDialog.current.showModal()}>Full screen</button>
            <dialog ref={previewDialog} closedby="any" className={s.gate + " " + s.expanded} aria-label="Full screen preview"
              onClick={event => {
                if (event.target === event.currentTarget) event.currentTarget.close();
              }}>
              <button className={s.restore} onClick={() => previewDialog.current.close()}>Restore</button>
              <div className={s.paper}>{paper}</div>
            </dialog>
            <DownloadPdf doc={doc} />
            <button onClick={async () => {
              if (mode !== "legacy" && !await confirmDocumentSave(owner.current)) {
                setStatus("Wait for your changes to sync and retry.");
                return;
              }
              const { downloadResumeDoc } = await import("@/lib/resumeExport");
              downloadResumeDoc({ ...doc, profile: p, selectedTemplate: template, useDraftSummary: mode !== "legacy" });
            }}>Download Word</button>

            {employer && (
              <Link href={`/candidate/jobs/${encodeURIComponent(job.id)}/apply?document=${encodeURIComponent(doc.id)}`}>
                Continue to application
              </Link>
            )}
          </div>
          {status && status !== "Saved" && <p role="status">{status}</p>}
          <p>
            Print preview · {doc.customization?.paperSize==="letter"?"Letter":"A4"}
          </p>
          {status === "Saved" && <NextStep message={label + " saved"} href={letterHref} action="Create a matching cover letter" />}
          {!job && <DocumentJobs snapshot={p} />}
          <div className={s.preview}>
            <div className={s.paper} style={{ zoom: width / (doc.customization?.paperSize==="letter"?816:794) }}>
              {paper}
            </div>
          </div>
        </div>
        <div className="resume-print-sheet" aria-hidden="true">
          {paper}
        </div>
      </>
    );
  }
  function edit(key,i=0){
    if(key==="design")return setPanel("Design");
    const custom=key.startsWith("custom:");
    if(custom){i=Number(key.split(":")[1]);key="customResumeSections"}
    const index=["personalInfo","professionalSummary","workExperience","education","technicalSkills","projects"].indexOf(key);
    move(index<0?6:index);
    requestAnimationFrame(()=>{
      const container=fields.current;
      const details=container?.querySelector('[data-section="'+key+'"]');
      if(details)details.open=true;
      const scope=details||container;
      const row=scope?.querySelector('[data-record="'+i+'"]')||scope;
      const input=row?.querySelector("input,textarea,button");
      input?.focus();input?.scrollIntoView({block:"nearest"});
    });
  }
  function move(index) {
    setPanel("");
    setStep(index);
    requestAnimationFrame(() => {
      document
        .querySelector('[aria-current="step"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      fields.current?.closest("main")?.scrollTo(0, 0);
    });
  }
  const more = [
    "certifications",
    "languages",
    "achievements",
    "additionalInformation",
    "publicationsResearch", "customResumeSections",
  ];
  const progress = profileProgress(p);
  const gap = progress.incompleteSections[0];
  const hints = {
    "personal-information": [0, "Complete contact details", "input[data-contact]"],
    "professional-headline": [0, "Add your professional title", "[data-headline]"],
    "professional-summary": [1, "Write a summary"],
    "work-experience": [2, "Add a role and employer"],
    education: [3, "Add a qualification and institution"],
    "technical-skills": [4, "List three technical skills"],
    projects: [5, "Describe a project"],
    certifications: [6, "Add a certification", null, 0],
    languages: [6, "Add a language", null, 1],
    "online-presence": [0, "Add a professional link", null, 0],
  };
  const hint = gap && hints[gap.id];
  function followHint() {
    const [index, , selector, detail] = hint;
    move(index);
    requestAnimationFrame(() => {
      const group = detail == null ? fields.current : fields.current?.querySelectorAll("details")[detail];
      if (!group) return;
      if (detail != null) group.open = true;
      const inputs = [...group.querySelectorAll(selector || "input:not([type=checkbox]), textarea")];
      const target = inputs.find(input => !input.value.trim()) || inputs[0] || group.querySelector("button");
      target?.focus();
      target?.scrollIntoView({block: "nearest"});
    });
  }
  function expand() {
    if (reusable) previewDialog.current.showModal();
    else setMode("preview");
  }
  async function advance() {
    if (warning) return setStatus(warning);
    if (!save(doc)) return;
    const revision = last.current;
    if (reusable || (await confirmDocumentSave(owner.current) && last.current === revision)) move(step + 1);
  }
  return (
    <div className={s.wrap + " " + s.builder}>
      <div inert={uploading} className={s.row}>
        <h1>
          {reusable ? "Master Profile" : academic ? "CV Builder" : "Resume Builder"}
        </h1>
        {context || (job?.id && <JobReturn className={s.line} id={job.id} />)}
        <button className={s.desktopPreview} onClick={expand}>Preview</button>
        {reusable && <Link href="/candidate/dashboard#application-history">{completedCount(getApplications())} completed applications · View history</Link>}
        {!reusable && (
          <>
            <button onClick={() => setMode("gallery")}>Change template</button>
            {kind === "resume" && !academic ? (
              <ResumeImprovement
                snapshot={p}
                target={target}
                undo={resumeImprovementUndo}
                remember={setResumeImprovementUndo}
                onApply={(changes, undo) => {
                  const snapshot = applyResumeImprovements(draftDoc.snapshot, changes, undo);
                  if (!snapshot) {
                    setStatus("One or more resume fields changed. Your current edits were kept.");
                    return false;
                  }
                  if (!save({ ...doc, snapshot }, true)) return false;
                  setSkillText(skills(snapshot));
                  return true;
                }}
              />
            ) : <button onClick={() => {setPanel("");move(1)}}>AI Improve</button>}
            <DownloadPdf doc={doc}/>
            {photoEnabled && <button aria-pressed={!!p.personalInfo.profilePhoto && doc.customization?.showPhoto!==false} onClick={()=>{
              if(!p.personalInfo.profilePhoto){move(0);requestAnimationFrame(()=>{const file=fields.current?.querySelector('input[type=file]');if(file){file.closest('details').open=true;file.focus()}});return}
              save({...doc,customization:{...doc.customization,studio:true,showPhoto:doc.customization?.showPhoto===false}})
            }}>{!p.personalInfo.profilePhoto?"Add photo":doc.customization?.showPhoto===false?"No Photo · Enable":"With Photo · Hide"}</button>}
            <ProfileUpdate apply={(before, after) => {
              const snapshot = applyDocumentChanges(p, before, after, academic);
              setSkillText(skills(snapshot));
              save({ ...doc, snapshot });
            }} />
            <button onClick={() => save({ ...doc, snapshot: draftDoc.snapshot })}>Save</button>
            {!!doc.history?.length && <details><summary>Version history</summary>
              {doc.history.map((version,i)=><button key={version.savedAt} type="button" onClick={()=>{
                if(!window.confirm("Restore this version? Your current draft will be kept in history if space permits.")) return;
                const restored=restoreVersion(doc,version);
                if(save(restored,true)){
                  setTemplate(restored.selectedTemplate || "");
                  setSkillText(skills(restored.snapshot));
                  setPanel("");
                  move(0);
                  if(!restored.selectedTemplate) setMode("gallery");
                }
              }}>Restore {i+1} · {new Date(version.updatedAt || version.savedAt).toLocaleString()}</button>)}
            </details>}

          </>
        )}
        <small role="status">{status}</small>

      </div>
      <Strength label={label + " strength"} percent={progress.percentage} hint={hint && hint[1]} onHint={followHint} />
      <div className={s.split+" "+(reusable?"":s.studio)}>
      <div className={s.editPane}>
      {!reusable&&<div className={s.row}>{["Edit","Add Section","Rearrange","Design","Content Check","ATS Check"].map(t=><button key={t} aria-pressed={(panel||"Edit")===t} onClick={()=>setPanel(t==="Edit"?"":t)}>{t}</button>)}</div>}
      {panel?<StudioTools panel={panel} doc={doc} edit={edit} save={next=>save({...next,customization:{...next.customization,studio:true}})} target={target} onTarget={v=>{setTarget(v);save({...doc,targetText:v})}}/>:<>
      <nav inert={uploading} className={s.steps} aria-label="Document sections">
        {steps.map((title, i) => (
          <button
            key={title}
            onClick={() => move(i)}
            aria-current={step === i ? "step" : undefined}
          >
            {title}
          </button>
        ))}
      </nav>
      <div className={s.contents} ref={fields}>
      {warning && <p role="status">{warning}</p>}
      <h2>
        {step + 1} / {steps.length} · {steps[step]}
      </h2>
      {uploading && <p role="status">Saving photo…</p>}
      {step === 0 && (
        <section className={s.box} inert={uploading}>
          <div className={s.fields}>
            {!reusable && (
              <label>
                Document name
                <input
                  value={doc.title}
                  onChange={(e) => save({ ...doc, title: e.target.value })}
                />
              </label>
            )}
            {Object.entries({
              fullName: "Full name",
              email: "Email",
              mobile: "Phone",
              city: "City",
              state: "State / Province",
              address: "Address",
              postalCode: "Postal Code",
              country: "Country",
            }).map(([key, title]) => (
              <label key={key}>
                {title}
                <input data-contact={key === "country" ? undefined : key}
                  type={
                    key === "email"
                      ? "email"
                      : key === "mobile"
                        ? "tel"
                        : "text"
                  }
                  value={p.personalInfo[key] || ""}
                  onChange={(e) =>
                    change({
                      personalInfo: {
                        ...p.personalInfo,
                        [key]: e.target.value,
                      },
                    })
                  }
                />
              </label>
            ))}
            <label>
              Professional title
              <input data-headline=""
                value={p.professionalHeadline}
                onChange={(e) =>
                  change({ professionalHeadline: e.target.value })
                }
              />
            </label>
          </div>
          {reusable && (
            <DashboardPhoto profile={p} refresh={() => {
              const profile = getProfileData();
              last.current = profile.updatedAt;
              setDoc(previous => ({ ...previous, snapshot: profile }));
            }} />
          )}
          {!reusable && (
            <ResumePhotoManager
              photoUrl={documentPhoto(p.personalInfo?.profilePhoto)}
              accountPhotoUrl={accountPhoto(getProfileData()) || ""}
              showPhoto={doc.customization?.showPhoto !== false}
              photoEnabled={photoEnabled}
              uploading={uploading}
              setUploading={setUploading}
              onUpload={(durableUrl) => setPhoto(durableUrl, "custom", true)}
              onDelete={() => setPhoto("", "account", false)}
              onResetAccount={() => setPhoto(accountPhoto(getProfileData()) || "", "account", true)}
              onToggleShow={(checked) =>
                save({
                  ...doc,
                  customization: {
                    ...doc.customization,
                    showPhoto: checked,
                  },
                })
              }
            />
          )}
          <details>
            <summary>Professional links</summary>
            {["linkedin", "github", "website"].map((key) => (
              <label key={key}>
                {key === "linkedin"
                  ? "LinkedIn"
                  : key === "github"
                    ? "GitHub"
                    : "Website"}
                <input
                  type="url"
                  value={p.socialLinks?.[key] || ""}
                  onChange={(e) =>
                    change({
                      socialLinks: { ...p.socialLinks, [key]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </details>
        </section>
      )}
      {step === 1 && <Summary p={p} change={change} targetRole={doc?.generation ? [job.title,job.company,job.description].join(" · ") : job?.title} />}
      {step === 2 && (
        <>
          <p>
            Include work, internships, industry or leadership roles here. Skip
            this section if you are starting out.
          </p>
          {record("workExperience")}
        </>
      )}
      {step === 3 && record("education")}
      {step === 4 && (
        <section className={s.box}>
          {!reusable&&<Writer task="Suggest supported skills" value={skillText} profile={p} apply={v=>{setSkillText(v);change({technicalSkills:[...new Set(v.split(",").map(x=>x.trim()).filter(Boolean))].map(skillName=>p.technicalSkills.find(x=>x.skillName===skillName)||{skillName})})}}/>}
          <label>
            Technical skills, separated by commas
            <textarea
              value={skillText}
              onChange={(e) => {
                setSkillText(e.target.value);
                change({
                  technicalSkills: e.target.value
                    .split(",")
                    .map((v) => v.trim())
                    .filter(Boolean)
                    .map(
                      (skillName) =>
                        p.technicalSkills.find(
                          (x) => x.skillName === skillName,
                        ) || { skillName },
                    ),
                });
              }}
            />
          </label>
        </section>
      )}
      {step === 5 && record("projects")}
      {step === 6 &&
        more.map((key) => (
          <details data-section={key} key={key} className={s.box} open={reusable && params.get("section")===key || undefined}>
            <summary>
              {groups[key][0]} ({p[key].length})
            </summary>
            {record(key)}
          </details>
        ))}
      </div>
      <div className={s.row + " " + s.actionBar} inert={uploading}>
        <button disabled={!step} onClick={() => move(step - 1)}>← Previous</button>
        {step < steps.length - 1 ? (
          <>
            <button type="button" onClick={() => move(step + 1)}>Skip section</button>
            <button className={s.primary} onClick={advance}>Save &amp; Continue: {steps[step + 1]} →</button>
          </>
        ) : reusable ? (
          <Link className={s.primary} href={progress.resumeUnlocked ? "/candidate/resume" : "/candidate/dashboard"}>
            {progress.resumeUnlocked ? "Create resume" : "Back to dashboard"} →
          </Link>
        ) : <button className={s.primary} onClick={expand}>Review &amp; Export →</button>}
      </div>
      </>}
      {reusable && status === "Profile saved" && progress.resumeUnlocked &&
        <NextStep message="Your profile is ready" href="/candidate/resume" action="Create an ATS resume" />}
      {!reusable && status === "Saved" && <NextStep message={label + " saved"}
        href={letterHref} action="Create a matching cover letter" />}
      {!reusable && (
        <details className={s.box} open={!!job}>
          <summary>Job keywords and formatting</summary>
          <p>
            Use clear section titles and text-based contact details. For a
            simpler reading order, choose Classic. Only add skills you can
            demonstrate.
          </p>
          <label>
            Job description
            <textarea
              value={target}
              onChange={(e) => {setTarget(e.target.value);save({...doc,targetText:e.target.value})}}
            />
          </label>
          {target && (
            <p>
              Words to review (local comparison) ·{" "}
              {compare(p, target).join(", ") || "No additional terms found"}
            </p>
          )}
        </details>
      )}
      </div>
      <LivePreview onEdit={edit} profile={p} template={template} customization={doc.customization} label={label} expand={expand} />
      </div>
      <button className={s.floatPreview} onClick={expand}>Preview</button>
      {reusable && <dialog ref={previewDialog} closedby="any" className={s.gate + " " + s.profileDialog}
        aria-label="Profile preview"
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <button type="button" className={s.dialogCloseBtn} aria-label="Close" title="Close" onClick={() => previewDialog.current.close()}>×</button>
        <ProfileSummary profile={p} />
      </dialog>}
      {!reusable && !job && <DocumentJobs snapshot={p} />}
    </div>
  );
}

function Route({ kind }) {
  const params = useSearchParams();
  if(kind==="resume" && params.get("kind")==="cv" && params.get("jobId") && !params.get("id"))
    return <JobCvStart />;
  const Legacy = archives[kind];
  return params.get("archive") === "1" ? (
    <Legacy />
  ) : (
    <Editor key={kind + params.toString()} params={params} kind={kind} />
  );
}
export default function Builder({ kind }) {
  return (
    <Suspense fallback={<p>Opening…</p>}>
      <Route kind={kind} />
    </Suspense>
  );
}
