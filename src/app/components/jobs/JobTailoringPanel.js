"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, GraduationCap, Mail, Printer, Send, Sparkles } from "lucide-react";
import { analyzeJobForProfile } from "@/lib/jobResumeTailor";
import { getProfileData } from "@/lib/profileManager";
import { createResumeVersion } from "@/services/resumeService";
import { createCoverLetter } from "@/services/coverLetterService";
import { saveApplication } from "@/lib/storage";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { cacheJobForSession } from "@/lib/sanitizeText";

export default function JobTailoringPanel({ job }) {
  const router = useRouter();
  const [coverOpen, setCoverOpen] = useState(false);
  const [coverDraft, setCoverDraft] = useState("");
  const [coverSaved, setCoverSaved] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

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

  const applyLink = getSafeHttpUrl(job.applyUrl) || getSafeHttpUrl(job.sourceUrl);

  function recordPackage(statusLabel, extra = {}) {
    cacheJobForSession(job);
    saveApplication({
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
    const isCv = kind === "cv";
    const created = createResumeVersion({
      title: `${job.title} — ${job.company} ${isCv ? "CV" : "Resume"}`,
      resumeFormat: isCv ? "academic-cv" : "chronological",
      templateId: isCv ? "enhancv-double-rule-serif" : analysis.recommendedTemplateId,
      jobTarget: {
        jobId: job.id,
        title: job.title,
        company: job.company,
        source: job.sourceName || job.source || "",
        applyUrl: applyLink || "",
      },
      customization: {
        headline: analysis.suggestedHeadline,
        summary: analysis.suggestedSummary,
        prioritizedSkills: analysis.prioritizedSkills,
      },
    });
    recordPackage("Documents prepared", { resumeId: created.id, documentType: isCv ? "CV" : "Resume" });
    router.push(`/candidate/${isCv ? "cv" : "resume"}?id=${encodeURIComponent(created.id)}&jobId=${encodeURIComponent(job.id)}`);
  }

  function handleOpenCoverLetter() {
    if (!coverDraft) {
      const name = profile?.personalInfo?.fullName || "Candidate";
      const headline = profile?.professionalHeadline || "experienced professional";
      const matched = analysis.matchedKeywords.slice(0, 5).join(", ");
      const summary = profile?.professionalSummary ? `${profile.professionalSummary}\n\n` : "";
      setCoverDraft(
        `Dear Hiring Team at ${job.company || "your organization"},\n\n` +
        `I am writing to apply for the ${job.title} role. As a ${headline}, I bring verified background${matched ? ` in ${matched}` : ""}.\n\n` +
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
      company: job.company,
      body: coverDraft.trim(),
    });
    recordPackage("Documents prepared", { coverLetterId: saved.id });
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
          <strong>AI Profile Match &amp; Document Tailoring</strong>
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

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="primary-btn" onClick={() => handleCreateTailored("resume")}>
          <FileText size={15} /> Create Resume for This Job
        </button>
        <button type="button" className="secondary-btn" onClick={() => handleCreateTailored("cv")}>
          <GraduationCap size={15} /> Create CV for This Job
        </button>
        <button type="button" className="secondary-btn" onClick={handleOpenCoverLetter}>
          <Mail size={15} /> {coverOpen ? "Hide Cover Letter" : "Generate Cover Letter"}
        </button>
        {applyLink && (
          <a
            href={applyLink}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-btn"
            onClick={() => {
              recordPackage("Application website opened");
              setStatusMsg("Recorded 'Application website opened' in your Dashboard Application History.");
            }}
          >
            <Send size={15} /> Apply on Original Website ↗
          </a>
        )}
      </div>

      {coverOpen && (
        <div style={{ display: "grid", gap: 8, paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>
            Job-Specific Cover Letter (grounded in your Master Profile)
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
