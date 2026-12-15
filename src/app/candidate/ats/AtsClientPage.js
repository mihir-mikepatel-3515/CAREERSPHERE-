"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  ScanSearch,
  Sparkles,
} from "lucide-react";

import { getProfileData } from "@/lib/profileManager";
import { listResumes } from "@/services/resumeService";
import { getAllJobs } from "@/services/jobService";
import { buildResumePlainText } from "@/lib/resumeExport";
import { analyzeJobForProfile, extractJobKeywords } from "@/lib/jobResumeTailor";

function computeAtsDiagnostics({ text, targetTitle, targetDesc, profile }) {
  const cleanText = String(text || "").trim();
  const lower = cleanText.toLowerCase();
  const wordCount = cleanText ? cleanText.split(/\s+/).filter(Boolean).length : 0;

  const structureChecks = [
    {
      label: "Contact details (email or phone)",
      passed: /[@]|\d{7,}/.test(cleanText),
      tip: "Include a professional email and reachable phone number in your header.",
    },
    {
      label: "Professional Summary section",
      passed: /summary|profile|objective|about/.test(lower),
      tip: "Add a concise 2–4 line summary aligned with your target role.",
    },
    {
      label: "Work Experience or Projects",
      passed: /experience|employment|projects|worked|led|built|developed/.test(lower),
      tip: "Include structured roles or projects with dates and scope.",
    },
    {
      label: "Education section",
      passed: /education|degree|university|college|bachelor|master|b\.tech|mba/.test(lower),
      tip: "List degrees, institutions, and graduation dates cleanly.",
    },
    {
      label: "Dedicated Skills list",
      passed: /skills|technologies|competencies|tools/.test(lower),
      tip: "Include a clear Skills section with scannable terms.",
    },
    {
      label: "Quantified outcomes (numbers / %)",
      passed: /(\d+%|\$\d+|\d+\+|reduced|increased|improved|delivered)/.test(lower),
      tip: "Highlight measurable results using percentages, volumes, or delivery times.",
    },
  ];

  const structurePassed = structureChecks.filter((c) => c.passed).length;
  const structureScore = Math.round((structurePassed / structureChecks.length) * 60);

  let keywordScore = 30;
  let matchedKeywords = [];
  let missingKeywords = [];

  if (targetTitle.trim() || targetDesc.trim()) {
    const kws = extractJobKeywords({ title: targetTitle, description: targetDesc });
    if (kws.length > 0) {
      matchedKeywords = kws.filter((kw) => lower.includes(kw.toLowerCase()));
      missingKeywords = kws.filter((kw) => !lower.includes(kw.toLowerCase()));
      keywordScore = Math.round((matchedKeywords.length / kws.length) * 40);
    }
  } else {
    const profileAnalysis = analyzeJobForProfile({}, profile || {});
    keywordScore = profileAnalysis.prioritizedSkills.length >= 4 ? 30 : 18;
  }

  const lengthBonus = wordCount >= 180 && wordCount <= 900 ? 10 : wordCount > 80 ? 5 : 0;
  const totalScore = Math.min(100, structureScore + keywordScore + lengthBonus);

  return {
    totalScore,
    wordCount,
    structureChecks,
    matchedKeywords,
    missingKeywords,
  };
}

export default function AtsAnalyzerPage() {
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);

  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [targetTitle, setTargetTitle] = useState("");
  const [targetDesc, setTargetDesc] = useState("");
  const [analyzedAt, setAnalyzedAt] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      const p = getProfileData();
      const list = listResumes();
      setProfile(p);
      setResumes(list);
      setJobs(getAllJobs());

      if (list.length > 0) {
        const first = list[0];
        setSelectedResumeId(first.id);
        setResumeText(
          buildResumePlainText({
            title: first.title,
            profile: p,
            customization: first.customization,
          })
        );
      } else if (p) {
        setResumeText(
          buildResumePlainText({
            title: "Master Profile",
            profile: p,
            customization: { summary: p.professionalSummary || "" },
          })
        );
      }
      setAnalyzedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    });
  }, []);

  const report = useMemo(
    () => computeAtsDiagnostics({ text: resumeText, targetTitle, targetDesc, profile }),
    [resumeText, targetTitle, targetDesc, profile]
  );

  function handleSelectResume(id) {
    setSelectedResumeId(id);
    const chosen = resumes.find((r) => r.id === id);
    if (!chosen) return;
    setResumeText(
      buildResumePlainText({
        title: chosen.title,
        profile,
        customization: chosen.customization,
      })
    );
    setAnalyzedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
  }

  function handleSelectJob(id) {
    setSelectedJobId(id);
    const job = jobs.find((j) => String(j.id) === String(id));
    if (!job) return;
    setTargetTitle(job.title || "");
    setTargetDesc(
      [
        job.description,
        ...(Array.isArray(job.skills) ? job.skills : []),
        ...(Array.isArray(job.requirements) ? job.requirements : []),
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  function handleDownloadReport() {
    const lines = [
      "CAREERSPHERE ATS READINESS ESTIMATE REPORT",
      `Generated: ${new Date().toLocaleString()}`,
      `Estimated Score: ${report.totalScore}% (${report.wordCount} words)`,
      targetTitle ? `Target Role: ${targetTitle}` : "",
      "",
      "STRUCTURE CHECKS:",
      ...report.structureChecks.map((c) => `[${c.passed ? "PASS" : "IMPROVE"}] ${c.label} — ${c.tip}`),
      "",
      report.matchedKeywords.length ? `MATCHED KEYWORDS: ${report.matchedKeywords.join(", ")}` : "",
      report.missingKeywords.length ? `MISSING KEYWORDS: ${report.missingKeywords.join(", ")}` : "",
      "",
      "Note: CareerSphere ATS scores are heuristic estimates to guide readability, not a guarantee of passing employer ATS systems.",
    ]
      .filter(Boolean)
      .join("\n");

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "careersphere-ats-report.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="cs-page">
      <div className="cs-page-heading">
        <div>
          <p className="cs-eyebrow">CAREERSPHERE · ATS ANALYZER</p>
          <h1>Resume ATS Readiness Checker</h1>
          <p>
            Analyze structure, readability, quantified impact, and keyword alignment against any job description.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cs-secondary-button"
            onClick={() =>
              setAnalyzedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
            }
          >
            <RefreshCw size={15} /> Recheck
          </button>
          <button type="button" className="cs-primary-button" onClick={handleDownloadReport}>
            <Download size={15} /> Export Report (.txt)
          </button>
        </div>
      </div>

      <div className="resume-split-editor">
        <div className="resume-editor-panel">
          <div className="resume-editor-body">
            {resumes.length > 0 && (
              <div className="resume-editor-field">
                <label htmlFor="ats-resume-select">Analyze saved Resume Studio version</label>
                <select
                  id="ats-resume-select"
                  className="resume-select-input"
                  value={selectedResumeId}
                  onChange={(e) => handleSelectResume(e.target.value)}
                >
                  <option value="">Custom pasted text</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title || "Untitled Resume"}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="resume-editor-field">
              <label htmlFor="ats-resume-text">Resume text (paste or upload .txt)</label>
              <input
                type="file"
                accept=".txt,.md"
                aria-label="Upload text resume"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then((txt) => {
                    setSelectedResumeId("");
                    setResumeText(txt);
                  });
                }}
              />
              <textarea
                id="ats-resume-text"
                rows={8}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text here to inspect structure and keyword match..."
              />
            </div>

            <div className="resume-editor-field">
              <label htmlFor="ats-job-select">Compare with CareerSphere job (optional)</label>
              <select
                id="ats-job-select"
                className="resume-select-input"
                value={selectedJobId}
                onChange={(e) => handleSelectJob(e.target.value)}
              >
                <option value="">Custom job description below</option>
                {jobs.slice(0, 20).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>

            <div className="resume-editor-field">
              <label htmlFor="ats-target-title">Target Job Title (optional)</label>
              <input
                id="ats-target-title"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="e.g. Product Designer"
              />
            </div>

            <div className="resume-editor-field">
              <label htmlFor="ats-target-desc">Target Job Description (optional)</label>
              <textarea
                id="ats-target-desc"
                rows={4}
                value={targetDesc}
                onChange={(e) => setTargetDesc(e.target.value)}
                placeholder="Paste requirements to check missing keywords..."
              />
            </div>
          </div>
        </div>

        <section className="cs-panel" style={{ display: "grid", gap: 18 }}>
          <div className="cs-job-score-head">
            <div>
              <span className="cs-eyebrow">ESTIMATED READINESS REPORT</span>
              <h2>{report.wordCount} words analyzed {analyzedAt ? `· Checked at ${analyzedAt}` : ""}</h2>
            </div>
            <strong className="cs-job-score-badge">{report.totalScore}% Estimate</strong>
          </div>

          <div className="cs-access-progress-track">
            <div className="cs-access-progress-fill" style={{ width: `${report.totalScore}%` }} />
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            {report.structureChecks.map((check) => (
              <div
                key={check.label}
                className={`cs-notif-item ${check.passed ? "" : "is-unread"}`}
                style={{ padding: 12 }}
              >
                {check.passed ? (
                  <CheckCircle2 size={18} style={{ color: "#15803d", flexShrink: 0 }} />
                ) : (
                  <AlertTriangle size={18} style={{ color: "#b45309", flexShrink: 0 }} />
                )}
                <div style={{ flex: 1 }}>
                  <strong>{check.label}</strong>
                  {!check.passed && <p>{check.tip}</p>}
                </div>
              </div>
            ))}
          </div>

          {report.matchedKeywords.length > 0 && (
            <div className="cs-job-kw-group">
              <strong>Matched Job Keywords ({report.matchedKeywords.length})</strong>
              <div className="cs-job-kw-chips is-matched">
                {report.matchedKeywords.map((kw) => (
                  <span key={kw}>{kw}</span>
                ))}
              </div>
            </div>
          )}

          {report.missingKeywords.length > 0 && (
            <div className="cs-job-kw-group">
              <strong>Missing Job Keywords ({report.missingKeywords.length})</strong>
              <div className="cs-job-kw-chips is-missing">
                {report.missingKeywords.map((kw) => (
                  <span key={kw}>{kw}</span>
                ))}
              </div>
            </div>
          )}

          <div className="resume-editor-note">
            <span>
              <ScanSearch size={14} style={{ display: "inline", marginRight: 6 }} />
              Estimate only: ATS scores reflect our structure &amp; keyword check, not an employer guarantee.
            </span>
            <Link href="/candidate/resume" className="resume-inline-reset">
              <FileText size={13} /> Edit in Resume Studio
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
