"use client";

import { useEffect, useRef, useState } from "react";
import Paper from "../components/resume/ResumeDocumentView";
import { forPrint } from "./document.mjs";
import s from "./Focus.module.css";

function ProfileSummary({ profile: p }) {
  const personal = p.personalInfo;
  return <div className={s.summary}>
    <h2>{personal.fullName || "Your name"}</h2>
    <strong>{p.professionalHeadline}</strong>
    <small>{[personal.email, personal.mobile, personal.city || personal.location, personal.country].filter(Boolean).join(" · ")}</small>
    <p>{p.professionalSummary}</p>
    {["workExperience","education","technicalSkills","projects","certifications","languages","achievements","additionalInformation","publicationsResearch","customResumeSections"].map(key => {
      const rows = (p[key] || []).filter(row => !row.isDeleted);
      return rows.length ? <section key={key}>
        <h3>{key.replace(/[A-Z]/g, c => " " + c.toLowerCase())}</h3>
        {rows.map((row, index) => <p key={row.id || index}>{typeof row === "string" ? row :
          [row.jobTitle, row.company, row.degree, row.institution, row.skillName, row.projectName, row.certificateName,
            row.language, row.title, row.sectionTitle, row.startDate, row.isCurrent ? "Present" : row.endDate,
            row.responsibilities, row.description, row.content, row.details].filter(Boolean).join(" · ")}</p>)}
      </section> : null;
    })}
    <small>{Object.values(p.socialLinks || {}).filter(Boolean).join(" · ")}</small>
  </div>;
}

export default function LivePreview({ profile, template, customization, label, expand }) {
  const paper = useRef(null);
  const [zoom, setZoom] = useState(.52);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setZoom(Math.min(1, entry.contentRect.width / 794));
    });
    observer.observe(paper.current);
    return () => observer.disconnect();
  }, []);
  return <aside className={s.live} aria-label="Live preview">
    <div className={s.row}><strong>Live {label.toLowerCase()} preview</strong>
      <button onClick={expand}>Expand</button>
    </div>
    <div ref={paper}>
      {label === "Profile" ? <ProfileSummary profile={profile} /> :
        <div className={s.paper} style={{ zoom }}>
          <Paper template={template} profile={forPrint(profile, template)} customization={customization} />
        </div>}
    </div>
  </aside>;
}

export { ProfileSummary };
