"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getManagedJobById } from "@/services/jobService";
import { createResumeVersion, listResumes } from "@/services/resumeService";
import Link from "next/link";
import { Download, FileText, GraduationCap, Plus, Sparkles } from "lucide-react";
import { getProfileData } from "@/lib/profileManager";

const CV_SECTIONS = [
  { title: "Academic History", key: "education", step: "education", fields: ["degree", "fieldOfStudy", "institution", "location", "startDate", "endDate", "grade", "description"] },
  { title: "Professional Experience", key: "workExperience", step: "work-experience", fields: ["jobTitle", "company", "location", "startDate", "endDate", "description", "achievements"] },
  { title: "Research & Publications", key: "publicationsResearch", step: "publications-research", fields: ["publicationType", "authors", "title", "publisher", "publicationDate", "doi", "url", "description"] },
  { title: "Awards, Grants & Achievements", key: "achievements", step: "achievements", fields: ["title", "organization", "date", "description"] },
  { title: "Projects & Research Work", key: "projects", step: "projects", fields: ["projectName", "role", "technologies", "duration", "url", "description"] },
  { title: "Certifications & Memberships", keys: ["certifications", "professionalMemberships"], step: "certifications", fields: ["certificateName", "name", "issuingOrganization", "organization", "issueDate", "description"] },
  { title: "Teaching, Clinical & Faculty Experience", key: "industryExperience", step: "industry-experience", fields: ["role", "jobTitle", "title", "organization", "institution", "location", "startDate", "endDate", "description"] },
  { title: "Community & Service", key: "volunteerExperience", step: "volunteer-experience", fields: ["role", "organization", "startDate", "endDate", "description"] },
];

function textValue(value) {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(", ");
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  return "";
}

function recordHeading(record) {
  return textValue(record?.degree) || textValue(record?.jobTitle) || textValue(record?.projectName) || textValue(record?.title) || textValue(record?.certificateName) || textValue(record?.name) || "Career record";
}

function recordSubheading(record) {
  return [record?.institution, record?.company, record?.organization, record?.publisher]
    .map(textValue)
    .filter(Boolean)
    .join(" · ");
}

export default function CvClientPage() {
  const [job,setJob] = useState(null);
  const [summary,setSummary] = useState("");
  const [saveError,setSaveError] = useState("");
  const [saved,setSaved] = useState(false);
  useEffect(()=>{
    const id = new URLSearchParams(window.location.search).get("jobId");
    let active = true;
    if (id) getManagedJobById(id).then(item=>{
      if (active && item) {
        setJob(item);
        const existing = listResumes().find(doc => doc.resumeFormat === "academic-cv" && doc.jobTarget?.jobId === item.id);
        setSummary(existing?.customization?.summary ?? getProfileData()?.professionalSummary ?? "");
        setSaved(Boolean(existing));
      }
    }).catch(()=>{ if (active) setJob(null); });
    return ()=>{ active=false; };
  },[]);
  const [profile, setProfile] = useState(null);
  const refresh = useCallback(() => setProfile(getProfileData() || {}), []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) refresh();
    });
    window.addEventListener("careersphere-profile-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("careersphere-profile-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  const sections = useMemo(() => CV_SECTIONS.map((section) => ({
    ...section,
    records: (section.keys || [section.key]).flatMap((key) =>
      Array.isArray(profile?.[key]) ? profile[key].map((record) => ({ ...record, __source: key })) : []
    ).filter((record) => record && typeof record === "object"),
  })), [profile]);

  if (!profile) return <div className="cs-page"><section className="cs-panel">Loading your CV records…</section></div>;

  const personal = profile.personalInfo || {};
  const fullName = textValue(personal.fullName) || "Your Curriculum Vitae";

  return (
    <div className="cs-page cs-cv-page">
      <header className="cs-cv-header">
        <div className="cs-cv-title">
          <span className="cs-cv-icon"><GraduationCap size={22} /></span>
          <div>
            <p className="cs-eyebrow">CAREERSPHERE · ACADEMIC CV</p>
            <h1>{fullName}</h1>
            <p>A cumulative, multi-page record of your academic and professional work.</p>
          </div>
        </div>
        <div className="cs-cv-actions">
          <Link href="/candidate/profile?mode=manual" className="cs-secondary-button"><Plus size={16} /> Add profile details</Link>
          <button type="button" className="cs-primary-button" onClick={() => window.print()}><Download size={16} /> Print / Save PDF</button>
        </div>
      </header>

      {job && <>
        <section className="package-review cv-controls">
          <h2>{job.title} · {job.company}</h2>
          <p>{job.description}</p>
          <label>Tailored CV summary
            <VoiceInput multiline ariaLabel="Voice Input for tailored CV summary">
              <textarea rows={4} value={summary} onChange={e=>{setSummary(e.target.value);setSaved(false);}}/>
            </VoiceInput>
          </label>
          <button type="button" disabled={saved} className="cs-primary-button" onClick={()=>{
            const {resume} = createResumeVersion({title:job.title+" — "+job.company+" — CV",resumeFormat:"academic-cv",
              jobTarget:{jobId:job.id,title:job.title,company:job.company}, customization:{summary,sections}});
            const persisted = listResumes().some(doc => doc.id === resume.id);
            setSaveError(persisted ? "" : "Could not save this CV. Check available browser storage.");
            setSaved(persisted);
          }}>{saved?"Version saved":"Save CV for this job"}</button>
          {saveError && <p role="alert">{saveError}</p>}
          <Link href={"/candidate/jobs/"+encodeURIComponent(job.id)+"?apply=1"}>Return to application</Link>
        </section>
        <p>{summary}</p>
      </>}
      <section className="cs-cv-contact" aria-label="CV contact information">
        {[personal.email, personal.mobile, personal.location, profile.socialLinks?.linkedin].map(textValue).filter(Boolean).map((item) => <span key={item}>{item}</span>)}
      </section>

      <div className="cs-cv-sections">
        {sections.map((section) => (
          <section className="cs-panel cs-cv-section" key={section.title}>
            <div className="cs-cv-section-heading">
              <div><FileText size={17} aria-hidden="true" /><h2>{section.title}</h2><span>{section.records.length}</span></div>
              <Link href={`/candidate/profile?mode=manual&section=${encodeURIComponent(section.step)}`} className="cs-text-link">Edit in Master Profile <Sparkles size={14} /></Link>
            </div>
            {section.records.length ? (
              <div className="cs-cv-records">
                {section.records.map((record, index) => (
                  <article className="cs-cv-record" key={record.id || `${section.title}-${index}`}>
                    <div className="cs-cv-record-heading"><h3>{recordHeading(record)}</h3><span>{[record.startDate, record.endDate || record.publicationDate || record.issueDate].map(textValue).filter(Boolean).join(" – ")}</span></div>
                    {recordSubheading(record) && <p className="cs-cv-record-subheading">{recordSubheading(record)}</p>}
                    {section.fields.map((field) => {
                      const value = textValue(record[field]);
                      if (!value || ["degree", "jobTitle", "projectName", "title", "certificateName", "name", "institution", "company", "organization", "publisher", "startDate", "endDate", "publicationDate", "issueDate", "location"].includes(field)) return null;
                      return <p className="cs-cv-record-detail" key={field}><strong>{field.replaceAll(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase())}:</strong> {value}</p>;
                    })}
                  </article>
                ))}
              </div>
            ) : <p className="cs-cv-empty">No records added yet. Add relevant information to your Master Profile to include it here.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
