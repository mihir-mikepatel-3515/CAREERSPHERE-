
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Bookmark,
  MapPin,
  BriefcaseBusiness,
  Wallet,
  Send,
  CheckCircle2,
  Clock3,
  FileText,
  Sparkles,
  AlertTriangle,
  Upload,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";

import {
  getSavedJobs,
  isJobSaved,
  toggleSavedJob,
  hasAppliedToJob,
  saveApplication,
} from "@/lib/storage";

import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";
import { getManagedJobById } from "@/services/jobService";
import { getResumeCollection } from "@/services/resumeService";
import { computeJobCompatibility } from "@/lib/utils";
import {
  cacheJobForSession,
  readCachedJobFromSession,
  sanitizeJobRecord,
} from "@/lib/sanitizeText";

import styles from "./JobFinder.module.css";

export default function JobDetails({ job: initialJob, jobId, basePath = "/candidate/jobs" }) {
  const router = useRouter();

  const [job, setJob] = useState(() => (initialJob ? sanitizeJobRecord(initialJob) : null));
  const [resolved, setResolved] = useState(Boolean(initialJob));
  const [detailError, setDetailError] = useState("");
  const [saved, setSaved] = useState(false);
  const [applied, setApplied] = useState(false);
  const [profile, setProfile] = useState(null);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyModalFullscreen, setApplyModalFullscreen] = useState(false);
  const [message, setMessage] = useState("");
  const [modalError, setModalError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedResumes, setSavedResumes] = useState([]);
  const [resumeMode, setResumeMode] = useState("existing");
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [uploadedResume, setUploadedResume] = useState(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    coverLetter: "",
    consent: false,
  });

  useEffect(() => {
    let cancelled = false;

    function hydrateResolvedJob(rawJob) {
      if (cancelled || !rawJob) return;
      const cleanJob = sanitizeJobRecord(rawJob);
      setJob(cleanJob);
      setResolved(true);
      cacheJobForSession(cleanJob);

      setSaved(isJobSaved(cleanJob.id));
      const alreadyApplied = hasAppliedToJob(cleanJob.id);
      setApplied(alreadyApplied);

      const loadedProfile = getProfileData();
      setProfile(loadedProfile);
      const personal = loadedProfile?.personalInfo || {};

      const collection = getResumeCollection();
      const resumeList = Array.isArray(collection?.resumes) ? collection.resumes : [];
      setSavedResumes(resumeList);

      const jobMatchResume = resumeList.find(
        (item) =>
          item?.jobTarget?.jobId === cleanJob.id ||
          item?.customization?.targetRole?.toLowerCase() ===
            String(cleanJob.title || "").toLowerCase()
      );
      if (resumeList.length > 0) {
        setResumeMode("existing");
        setSelectedResumeId(jobMatchResume?.id || resumeList[0]?.id || "");
      } else {
        setResumeMode("upload");
        setSelectedResumeId("");
      }

      setForm((current) => ({
        ...current,
        fullName: personal.fullName || "",
        email: personal.email || "",
        phone: personal.mobile || "",
      }));

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("apply") === "1" && !alreadyApplied && getCurrentMember()) {
          setShowApplyForm(true);
        }
      }
    }

    queueMicrotask(() => {
      if (cancelled) return;

      const cachedLive = jobId ? readCachedJobFromSession(jobId) : null;
      const savedMatch = jobId
        ? getSavedJobs().find((item) => String(item.id) === String(jobId))
        : null;
      const currentJob =
        (jobId ? getManagedJobById(jobId) : null) ||
        initialJob ||
        cachedLive ||
        savedMatch;

      if (!currentJob && String(jobId || "").startsWith("LIVE-")) {
        fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" })
          .then(async (response) => {
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || "Unable to load this live job.");
            hydrateResolvedJob(payload.job || null);
          })
          .catch((error) => {
            if (!cancelled) {
              setDetailError(error.message || "Unable to load this live job.");
              setResolved(true);
            }
          });
        return;
      }

      if (!currentJob) {
        setJob(null);
        setResolved(true);
        return;
      }

      hydrateResolvedJob(currentJob);
    });

    return () => {
      cancelled = true;
    };
  }, [initialJob, jobId]);

  if (!resolved) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>Loading job details...</div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyState}>
            <h3>Job listing not found</h3>
            <p>{detailError || "This listing may have expired or been removed from its source."}</p>
            <Link href={basePath} className={styles.primaryButton}>
              Back to job search
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const compatibility = computeJobCompatibility(job, profile);

  function handleSave() {
    if (!getCurrentMember()) {
      router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
      return;
    }

    const result = toggleSavedJob(job);
    setSaved(result.saved);

    setMessage(
      result.saved
        ? "Job saved to your list."
        : "Job removed from your saved list."
    );
  }

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleApply(event) {
    event.preventDefault();
    setModalError("");

    if (!form.fullName.trim() || !form.email.trim()) {
      setModalError("Please enter your name and email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setModalError("Please enter a valid email address.");
      return;
    }

    if (resumeMode === "build") {
      setModalError(
        "Click \"Build Resume for This Job\" to create a tailored version first, or select/upload an existing resume."
      );
      return;
    }

    let attachedResume = null;
    if (resumeMode === "existing") {
      const chosen = savedResumes.find((r) => r.id === selectedResumeId);
      if (!chosen) {
        setModalError("Please select an existing resume, upload a file, or build one for this job.");
        return;
      }
      attachedResume = {
        mode: "existing",
        resumeId: chosen.id,
        title: chosen.title || "CareerSphere Resume",
        template: chosen.selectedTemplate || "classic",
      };
    } else if (resumeMode === "upload") {
      if (!uploadedResume?.name) {
        setModalError("Please upload your existing resume file (PDF, DOCX, or TXT).");
        return;
      }
      attachedResume = {
        mode: "upload",
        fileName: uploadedResume.name,
        fileSize: uploadedResume.size,
        fileType: uploadedResume.type,
      };
    }

    if (!form.consent) {
      setModalError("Please confirm the demo application consent.");
      return;
    }

    setSubmitting(true);

    const result = saveApplication({
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salary: job.salary,
      applicant: {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      },
      resume: attachedResume,
      coverLetter: form.coverLetter.trim(),
    });

    setSubmitting(false);

    if (!result.success) {
      if (result.application) {
        setApplied(true);
        setModalError("You already have an application record for this job.");
      } else {
        setModalError(result.message || "Unable to save application.");
      }
      return;
    }

    setApplied(true);
    setShowApplyForm(false);
    setMessage("Your demo application record has been saved.");

    router.push("/candidate/applications");
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link href={basePath} className={styles.backLink}>
          <ArrowLeft size={17} />
          Back to job search
        </Link>

        <article className={styles.detailsCard}>
          <span className={styles.demoBadge}>{job.isLive ? `LIVE · ${job.source || "Job provider"}` : "DEMO LISTING"}</span>

          <div className={styles.detailsCompanyLogo}>
            {job.company?.charAt(0)?.toUpperCase() || "C"}
          </div>

          <h1 className={styles.detailsTitle}>{job.title}</h1>
          <h2 className={styles.detailsCompany}>{job.company}</h2>

          <div className={styles.detailsMeta}>
            <span><MapPin size={16} />{job.location}</span>
            <span><BriefcaseBusiness size={16} />{job.experience}</span>
            <span><Clock3 size={16} />{job.employmentType}</span>
            <span><Wallet size={16} />{job.salary}</span>
          </div>

          <div className={styles.tagRow}>
            <span className={styles.tag}>{job.workMode}</span>
            <span className={styles.tag}>{job.category}</span>

            {(job.skills || []).map((skill) => (
              <span className={styles.skillTag} key={skill}>
                {skill}
              </span>
            ))}
          </div>

          <div className={styles.detailsActions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => {
                if (!getCurrentMember()) {
                  router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}?apply=1`)}`);
                  return;
                }

                if (applied) {
                  router.push("/candidate/applications");
                } else {
                  cacheJobForSession(job);
                  setShowApplyForm(true);
                  setModalError("");
                  setMessage("");
                }
              }}
            >
              {applied ? <CheckCircle2 size={17} /> : <Send size={17} />}
              {applied ? "View application" : "Apply for this job"}
            </button>

            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleSave}
            >
              <Bookmark
                size={17}
                fill={saved ? "currentColor" : "none"}
              />
              {saved ? "Saved job" : "Save this job"}
            </button>

            <Link
              href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
              className={styles.secondaryButton}
              onClick={() => cacheJobForSession(job)}
            >
              <FileText size={17} />
              Make Resume / CV for this job
            </Link>
          </div>

          {message && (
            <p className={styles.applicationMessage} role="status">
              {message}
            </p>
          )}

          <div className={styles.detailsSection}>
            <h3>About this role</h3>
            <p style={{ whiteSpace: "pre-line" }}>{job.description}</p>
          </div>

          <div className={styles.detailsSection}>
            <h3>Responsibilities</h3>
            {(job.responsibilities || []).length > 0 ? (
              <ul>
                {job.responsibilities.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>Review the role overview above for core responsibilities and day-to-day expectations.</p>
            )}
          </div>

          <div className={styles.detailsSection}>
            <h3>Requirements</h3>
            {(job.requirements || []).length > 0 ? (
              <ul>
                {job.requirements.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>Match your core technical skills, tools, and experience directly from your Master Profile.</p>
            )}
          </div>

          <div className={styles.compatibilityCard}>
            <div className={styles.compatibilityScorePane}>
              <span>OVERALL MATCH</span>
              <strong>{compatibility.score}%</strong>
              <div className={styles.compatibilityTrack}>
                <div style={{ width: `${compatibility.score}%` }} />
              </div>
              <p>
                {profile
                  ? "Based on your approved Master Profile skills and experience."
                  : "Sign in and complete your Master Profile for a personalized report."}
              </p>
              <Link
                href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
                className={styles.primaryButton}
                onClick={() => cacheJobForSession(job)}
              >
                <Sparkles size={16} />
                Make Resume / CV for this job
              </Link>
            </div>

            <div className={styles.compatibilityBreakdown}>
              <div className={`${styles.compatItem} ${styles.compatPositive}`}>
                <strong>
                  <CheckCircle2 size={15} /> Matching qualifications &amp; skills
                </strong>
                <p>
                  {compatibility.qualifications.length > 0
                    ? compatibility.qualifications.join(" ")
                    : "Complete your education and skills to surface matches."}
                </p>
              </div>

              <div className={`${styles.compatItem} ${styles.compatPositive}`}>
                <strong>
                  <CheckCircle2 size={15} /> Transferable strengths
                </strong>
                <p>
                  {compatibility.transferable.length > 0
                    ? compatibility.transferable.join(" ")
                    : "Add work history and a summary to highlight transferable experience."}
                </p>
              </div>

              <div className={`${styles.compatItem} ${styles.compatWarning}`}>
                <strong>
                  <AlertTriangle size={15} /> Experience &amp; skill gaps
                </strong>
                <p>
                  {compatibility.gaps.length > 0
                    ? compatibility.gaps.join(" ")
                    : "No obvious skill gaps detected for the listed requirements."}
                </p>
              </div>
            </div>
          </div>

          <div className={styles.demoWarning}>
            {job.isLive
              ? `Listing supplied by ${job.source || "job provider"}. Your application is prepared and tracked in-app inside CareerSphere.`
              : "This application is stored securely in your CareerSphere account and increments your Applied Jobs count upon completion."}
          </div>
        </article>
      </div>

      {showApplyForm && (
        <div
          className={styles.applyModalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              if (applyModalFullscreen) {
                setApplyModalFullscreen(false);
              } else {
                setShowApplyForm(false);
              }
            }
          }}
        >
          <section
            className={`${styles.applyModal} ${applyModalFullscreen ? "cs-modal-fullscreen" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-modal-title"
          >
            <header className={styles.applyModalHeader}>
              <div>
                <span className={styles.eyebrow}>IN-APP JOB APPLICATION</span>
                <h2 id="apply-modal-title">Apply for {job.title}</h2>
                <p>{job.company}</p>
              </div>

              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  onClick={() => setApplyModalFullscreen((v) => !v)}
                  aria-label={applyModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                  title={applyModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {applyModalFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApplyModalFullscreen(false);
                    setShowApplyForm(false);
                  }}
                  aria-label="Close application form"
                  title="Close"
                >
                  <X size={21} />
                </button>
              </div>
            </header>

            <form onSubmit={handleApply} className={styles.applyForm}>
              <label>
                Full name *
                <input
                  value={form.fullName}
                  onChange={(event) =>
                    updateForm("fullName", event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Email address *
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    updateForm("email", event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Phone number
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    updateForm("phone", event.target.value)
                  }
                />
              </label>

              <div className={styles.resumeRequiredBox}>
                <div className={styles.resumeRequiredHead}>
                  <strong>Choose How to Apply *</strong>
                  <span>Option 1: Use existing resume · Option 2: Make CV for this job</span>
                </div>

                <div className={styles.resumeModeTabs} role="tablist" aria-label="Resume option">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resumeMode === "existing"}
                    className={`${styles.resumeModeBtn} ${
                      resumeMode === "existing" ? styles.resumeModeBtnActive : ""
                    }`}
                    onClick={() => {
                      setResumeMode("existing");
                      setModalError("");
                    }}
                  >
                    <FileText size={14} /> 1. Existing Saved ({savedResumes.length})
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={resumeMode === "upload"}
                    className={`${styles.resumeModeBtn} ${
                      resumeMode === "upload" ? styles.resumeModeBtnActive : ""
                    }`}
                    onClick={() => {
                      setResumeMode("upload");
                      setModalError("");
                    }}
                  >
                    <Upload size={14} /> 1b. Upload Existing
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={resumeMode === "build"}
                    className={`${styles.resumeModeBtn} ${
                      resumeMode === "build" ? styles.resumeModeBtnActive : ""
                    }`}
                    onClick={() => {
                      setResumeMode("build");
                      setModalError("");
                    }}
                  >
                    <Sparkles size={14} /> 2. Make CV for This Job
                  </button>
                </div>

                {resumeMode === "existing" && (
                  <div className={styles.resumeOptionBody}>
                    {savedResumes.length > 0 ? (
                      <>
                        <select
                          aria-label="Select a saved CareerSphere resume"
                          value={selectedResumeId}
                          onChange={(e) => setSelectedResumeId(e.target.value)}
                        >
                          {savedResumes.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.title || "Untitled Resume"}
                              {item.jobTarget?.jobId === job.id ? " (Tailored for this job)" : ""}
                            </option>
                          ))}
                        </select>
                        <Link
                          href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
                          className={styles.resumeTailorInline}
                          onClick={() => cacheJobForSession(job)}
                        >
                          Or switch to Option 2: Make a tailored CV for {job.title} →
                        </Link>
                      </>
                    ) : (
                      <p className={styles.resumeEmptyHint}>
                        No saved CareerSphere resumes yet. Upload an existing resume file or build one tailored to this job.
                      </p>
                    )}
                  </div>
                )}

                {resumeMode === "upload" && (
                  <div className={styles.resumeOptionBody}>
                    <label className={styles.resumeUploadDrop}>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) {
                            setUploadedResume({
                              name: file.name,
                              size: file.size,
                              type: file.type,
                            });
                            setModalError("");
                          }
                        }}
                      />
                      <Upload size={16} />
                      <span>
                        {uploadedResume
                          ? `Selected: ${uploadedResume.name} (${Math.max(1, Math.round(uploadedResume.size / 1024))} KB)`
                          : "Choose PDF, DOCX, or TXT resume file"}
                      </span>
                    </label>
                  </div>
                )}

                {resumeMode === "build" && (
                  <div className={styles.resumeBuildCallout}>
                    <p>
                      Create an ATS-aligned resume specifically tailored to{" "}
                      <strong>{job.title}</strong> at{" "}
                      <strong>{job.company}</strong> ({compatibility.score}% profile match) using this job&apos;s exact requirements, then submit your application directly.
                    </p>
                    <Link
                      href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
                      className={styles.primaryButton}
                      onClick={() => cacheJobForSession(job)}
                    >
                      <Sparkles size={15} /> Make Resume / CV for This Job
                    </Link>
                  </div>
                )}
              </div>

              <label>
                Cover letter / Introduction
                <textarea
                  rows={5}
                  value={form.coverLetter}
                  onChange={(event) =>
                    updateForm("coverLetter", event.target.value)
                  }
                  placeholder="Briefly introduce yourself and explain your interest in this role."
                />
              </label>

              <label className={styles.applyConsent}>
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(event) =>
                    updateForm("consent", event.target.checked)
                  }
                />
                <span>
                  I understand this is a demo application. My information
                  will be saved locally and will not be sent to an employer.
                </span>
              </label>

              {modalError && (
                <p className={styles.applicationMessage} role="alert">
                  {modalError}
                </p>
              )}

              <button
                type="submit"
                className={styles.primaryButton}
                disabled={submitting}
              >
                <Send size={17} />
                {submitting ? "Saving..." : "Save Demo Application"}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
