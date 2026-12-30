"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, FileText, Mail, Printer, Send, Sparkles } from "lucide-react";
import { rememberImportedJob } from "../../focus/JobCv";
import SmartApplyModal from "./SmartApplyModal";
import { analyzeJobForProfile } from "@/lib/jobResumeTailor";
import { getProfileData } from "@/lib/profileManager";
import { createCoverLetter } from "@/services/coverLetterService";
import { confirmedDate } from "@/lib/jobs/completion.mjs";
import { listResumes } from "@/services/resumeService";
import { saveApplication, getApplications, updateApplicationDetails, updateApplicationStatus } from "@/lib/storage";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { cacheJobForSession } from "@/lib/sanitizeText";

export default function JobTailoringPanel({ job, basePath }) {
  const router = useRouter();
  const [applying,setApplying]=useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [coverDraft, setCoverDraft] = useState("");
  const [coverSaved, setCoverSaved] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const params = useSearchParams();
  const [documents] = useState(() => listResumes());
  const [selected, setSelected] = useState(() => documents.find(doc => doc.id === params.get("document"))?.id || "");
  const selectedDoc = documents.find(doc => doc.id === selected);
  const selectedKind = selectedDoc?.kind === "cv" || selectedDoc?.resumeFormat === "academic-cv" ? "cv" : "resume";
  const attachment = selectedDoc ? { resumeId: selected, documentType: selectedKind === "cv" ? "CV" : "Resume" } : {};
  const profile = useMemo(() => getProfileData(), []);
  const analysis = useMemo(() => {
    if (!job) return null;
    return analyzeJobForProfile(
      {
        title: job.title || "",
        company: job.company || "",
        description: job.description || "",
        skillsList: Array.isArray(job.skills) ? job.skills : [],
      },
      profile
    );
  }, [job, profile]);

  if (!job || !analysis) return null;

  const applyLink = getSafeHttpUrl(job.recruitment?.apply) || getSafeHttpUrl(job.applyUrl) || getSafeHttpUrl(job.sourceUrl);

  function recordPackage(statusLabel, extra = {}) {
    cacheJobForSession(job);
    const existing = getApplications().find(item => String(item.jobId) === String(job.id));
    if (existing) {
      const details = updateApplicationDetails(existing.id, extra);
      if (!details.success || confirmedDate(existing) || existing.status === statusLabel) return details;
      return updateApplicationStatus(existing.id, statusLabel);
    }
    return saveApplication({
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      location: job.location || "",
      source: job.sourceName || job.source || "",
      applyUrl: applyLink || "",
      status: statusLabel,
      ...extra,
    });
  }

  function handleCreateTailored(kind) {
    cacheJobForSession(job);
    router.push(`/candidate/${kind === "cv" ? "cv" : "resume"}?jobId=${encodeURIComponent(job.id)}`);
  }

  function handleOpenCoverLetter() {
    if (!coverDraft) {
      const name = profile?.personalInfo?.fullName || "Candidate";
      const headline = profile?.professionalHeadline || "";
      const matched = analysis.matchedKeywords.slice(0, 5).join(", ");
      const summary = profile?.professionalSummary ? `${profile.professionalSummary}\n\n` : "";
      setCoverDraft(
        `Dear Hiring Team at ${job.company || "your organization"},\n\n` +
        `I am writing to apply for the ${job.title} role. ${headline ? `My professional focus is ${headline}. ` : ""}${matched ? `Relevant areas include ${matched}.` : ""}\n\n` +
        `${summary}` +
        `Thank you for considering my application.\n\nSincerely,\n${name}`
      );
    }
    setCoverOpen((v) => !v);
  }

  function handleSaveCoverLetter() {
    if (!coverDraft.trim()) return;
    const saved = createCoverLetter({
      title: `${job.title} — ${job.company} Cover Letter`,
      jobTitle: job.title,
      companyName: job.company,
      linkedJobId: job.id,
      body: coverDraft.trim(),
    });
    recordPackage("Documents prepared", { coverLetterId: saved.letter.id });
    setCoverSaved(true);
    setStatusMsg("Cover letter saved to your application package.");
  }

  return (
    <section
      aria-label="Profile Match and Job Tailoring"
      style={{
        marginTop: 18,
        padding: 16,
        borderRadius: 12,
        border: "1px solid var(--border-subtle)",
        background: "var(--bg-app)",
        display: "grid",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={17} />
          <strong>Prepare your application</strong>
        </div>
        <span style={{ fontWeight: 700, fontSize: 14 }}>
          Estimated Alignment: {analysis.matchScore}%
        </span>
      </div>
      <small style={{ color: "var(--text-secondary)" }}>
        Estimated alignment based on your approved Master Profile — not a guaranteed employer ATS result.
      </small>

      {analysis.matchedKeywords.length > 0 && (
        <div style={{ fontSize: 13 }}>
          <strong>Matching skills &amp; keywords:</strong>{" "}
          <span>{analysis.matchedKeywords.join(", ")}</span>
        </div>
      )}

      {analysis.missingKeywords.length > 0 && (
        <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          <strong>Missing or unconfirmed requirements:</strong>{" "}
          <span>{analysis.missingKeywords.slice(0, 8).join(", ")}</span>
        </div>
      )}

      <label>Apply With Existing Resume
        <select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{documents.length ? "Choose a saved resume" : "No saved resumes yet"}</option>
          {documents.map(doc => <option value={doc.id} key={doc.id}>{doc.title}</option>)}
        </select>
      </label>
      {selected && <button type="button" className="secondary-btn" onClick={() => {
        cacheJobForSession(job);
        router.push(`/candidate/${selectedKind}?id=${encodeURIComponent(selected)}&jobId=${encodeURIComponent(job.id)}&print=1`);
      }}>Preview selected document</button>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {basePath === "/candidate/jobs" && <button type="button" className="primary-btn" onClick={()=>{
          if(String(job.id).startsWith("EXT-")) rememberImportedJob(job);
          cacheJobForSession(job);
          router.push("/candidate/resume/new?kind=cv&jobId="+encodeURIComponent(job.id));
        }}>Make CV for This Job</button>}
        <button type="button" className="primary-btn" onClick={() => handleCreateTailored("resume")}>
          <FileText size={15} /> Create Resume for This Job
        </button>
        <button type="button" className="secondary-btn" onClick={()=>setApplying(true)}>
          {selected?"Review application":"Choose or upload resume"}
        </button>
        {applying && <SmartApplyModal job={job} profile={profile} initialResumeId={selected} onClose={()=>setApplying(false)}/>}
        <button type="button" className="secondary-btn" onClick={handleOpenCoverLetter}>
          <Mail size={15} /> {coverOpen ? "Hide Cover Letter" : "Generate Cover Letter"}
        </button>
        {applyLink && (
          <a
            href={applyLink}
            rel="noopener noreferrer"
            className="secondary-btn"
            onClick={() => {
              recordPackage("Application website opened", attachment);
              setStatusMsg("Recorded 'Application website opened' in your Dashboard Application History.");
            }}
          >
            <Send size={15} /> Continue to employer website
          </a>
        )}
      </div>

      <p>Complete submission on the employer website. Return here to confirm it for your records.</p>
      <button type="button" className="secondary-btn" onClick={() => {
        const result = recordPackage("Applied — user confirmed", attachment);
        setStatusMsg(result.success ? "Application marked as submitted in your history." : "Unable to save confirmation.");
      }}>I submitted this application</button>
      {coverOpen && (
        <div style={{ display: "grid", gap: 8, paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>
            Job-Specific Cover Letter (grounded in your Master Profile)
            <VoiceInput multiline ariaLabel="Voice Input for tailored cover letter">
              <textarea
                rows={8}
                value={coverDraft}
                onChange={(e) => {
                  setCoverDraft(e.target.value);
                  setCoverSaved(false);
                }}
                style={{
                  width: "100%",
                  marginTop: 6,
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid var(--border-subtle)",
                  background: "var(--input-bg)",
                  color: "var(--text-primary)",
                  font: "inherit",
                }}
              />
            </VoiceInput>
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="primary-btn" onClick={handleSaveCoverLetter}>
              <CheckCircle2 size={15} /> {coverSaved ? "Saved" : "Save Cover Letter"}
            </button>
            <button type="button" className="secondary-btn" onClick={() => window.print()}>
              <Printer size={15} /> Print / PDF
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div role="status" style={{ fontSize: 13, color: "var(--accent-primary)", fontWeight: 500 }}>
          {statusMsg}
        </div>
      )}
    </section>
  );
}
