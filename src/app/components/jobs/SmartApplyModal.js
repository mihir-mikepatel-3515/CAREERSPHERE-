"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  FileText,
  Mail,
  Upload,
  X,
} from "lucide-react";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import { getPortfolioCollection } from "@/services/portfolioService";
import { getCurrentMember } from "@/lib/memberAuth";

import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { useToast } from "@/context/ToastContext";
import DownloadPdf from "@/app/focus/DownloadPdf";
import styles from "./SmartApplyModal.module.css";

export default function SmartApplyModal({ job, profile, initialResumeId, onClose }) {
  const router=useRouter();
  const toast = useToast();
  const [step, setStep] = useState(initialResumeId && getCurrentMember()?.id?"existing":"options"); // "options" | "existing" | "upload" | "review"
  const [resumes] = useState(() => (typeof window !== "undefined" ? listResumes() : []));
  const [letters] = useState(() => (typeof window !== "undefined" ? listCoverLetters() : []));
  const [portfolios] = useState(() =>
    typeof window !== "undefined"
      ? (getPortfolioCollection().portfolios || []).filter((p) => Boolean(p.publicSlug))
      : []
  );

  const [selectedResumeId, setSelectedResumeId] = useState(()=>initialResumeId||resumes.find(r=>r.jobTarget?.jobId===job.id)?.id||"");
  const [selectedLetterId, setSelectedLetterId] = useState(()=>letters.find(l=>l.linkedJobId===job.id)?.id||"");
  const [selectedPortfolioSlug, setSelectedPortfolioSlug] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [consent,setConsent]=useState(false);
  const [uploadError, setUploadError] = useState("");
  const [failure,setFailure]=useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const member = useMemo(() => getCurrentMember(), []);
  const selectedResume = useMemo(
    () => resumes.find((r) => r.id === selectedResumeId) || null,
    [resumes, selectedResumeId]
  );
  const selectedLetter = useMemo(
    () => letters.find((l) => l.id === selectedLetterId) || null,
    [letters, selectedLetterId]
  );
  const applyHref = getSafeHttpUrl(job?.recruitment?.apply)||getSafeHttpUrl(job?.applyUrl || job?.sourceUrl);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    setUploadError("");
    setUploadedFile(null);
    if (!file) return;
    setFailure("");
    const okType = /\.(pdf|docx|doc)$/i.test(file.name);
    if (!okType) {
      setUploadError("Please upload a PDF, DOC, or DOCX file.");
      return;
    }
    if (!file.size || file.size > 5 * 1024 * 1024) {
      setUploadError("File size must be 5 MB or smaller.");
      return;
    }
    setConsent(false);
    setUploadedFile({ name: file.name, size: file.size, file });
    setSelectedResumeId("");

  }

  async function persistApplication({ openOfficial, prepare }) {
    if (submitting) return;
    setSubmitting(true);
    setFailure("");
    if(uploadedFile && !consent){setFailure("Confirm private storage or remove the upload before continuing.");setSubmitting(false);return;}
    const tab=openOfficial && applyHref ? window.open("about:blank","_blank"):null;
    if(tab)tab.opener=null;
    try {
      if(openOfficial&&!tab)throw Error("Allow pop-ups to open the employer website.");
      if(member?.id){
        let resumeFile=uploadedFile?.path;
        if(uploadedFile?.file&&!resumeFile){
          const form=new FormData();form.append("file",uploadedFile.file);
          const upload=await fetch("/api/jobs/applications/upload",{method:"POST",body:form});
          const payload=await upload.json();
          if(!upload.ok||!payload.resumeFile)throw Error(payload.message||"Resume upload failed.");
          resumeFile=payload.resumeFile;
          setUploadedFile({...uploadedFile,path:resumeFile});
        }
        const response=await fetch("/api/jobs/applications",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({
            jobId:String(job.id),resumeId:selectedResume?.id,resumeFile,
            coverLetterId:selectedLetter?.id,
            portfolioUrl:selectedPortfolioSlug?window.location.origin+"/p/"+encodeURIComponent(selectedPortfolioSlug):undefined,
            preparationStage:openOfficial?"Application Opened":selectedResume||resumeFile?"Ready to Apply":"Preparing Application",
            jobSnapshot:{title:job.title,company:job.company,location:job.location,sourceName:job.sourceName,sourceUrl:applyHref}
          })
        });
        const result=await response.json();
        if(!response.ok||!result.success)throw Error(result.message||"Could not save your application.");
        if(prepare){
          router.push("/candidate/jobs/"+encodeURIComponent(job.id)+"/apply?prepared="+encodeURIComponent(result.application.id));
          onClose();
          return;
        }
        toast?.success?.(openOfficial?"Application opened. Confirm submission later in Applications.":"Progress saved to Applications.");
      }
      if(tab)tab.location.replace(applyHref);
      onClose();
    } catch(error){
      tab?.close();
      setFailure(error.message||"Unable to save progress. Try again.");
    } finally {setSubmitting(false);}
  }

  if (typeof document === "undefined" || !job) return null;

  const jobIdParam = encodeURIComponent(job.id);

  return createPortal(
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={`Apply for ${job.title}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.dialog}>
        <header className={styles.header}>
          <div>
            <h2>Apply for {job.title}</h2>
            <p>{job.company}{job.location ? ` · ${job.location}` : ""}</p>
          </div>
          <button type="button" className={styles.closeBtn} aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </header>

        <div className={styles.body}>
          {!member && (
            <div className={styles.sectionBox}>
              <h3>Sign in to save &amp; prepare documents</h3>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
                Guests can continue directly to the official listing, or sign in to tailor Resumes, CVs, Cover Letters, and track your application.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={`/login?next=${encodeURIComponent(`/candidate/jobs/${job.id}`)}`}
                  className={styles.primaryBtn}
                >
                  Sign In to Prepare Documents
                </Link>
              </div>
            </div>
          )}

          {step === "options" && (
            <>
              <div className={styles.optionGrid}>
                {member && (
                  <>
                    <button
                      type="button"
                      className={styles.optionCard}
                      onClick={() => {setUploadedFile(null);setStep("existing");}}
                    >
                      <strong><FileText size={16} /> Apply with Existing Resume</strong>
                      <span>Choose from your saved Resumes &amp; CVs ({resumes.length} available).</span>
                    </button>

                    <button
                      type="button"
                      className={styles.optionCard}
                      onClick={() => {setSelectedResumeId("");setStep("upload");}}
                    >
                      <strong><Upload size={16} /> Upload Resume</strong>
                      <span>Attach a PDF, DOC, or DOCX file without overwriting your Master Profile.</span>
                    </button>

                    <Link
                      href={`/candidate/resume?jobId=${jobIdParam}`}
                      className={styles.optionCard}
                      onClick={onClose}
                    >
                      <strong><FileText size={16} /> Create Resume for This Job</strong>
                      <span>Tailor a new Resume using your Master Profile and this job description.</span>
                    </Link>

                    <Link
                      href={`/candidate/cover-letters?jobId=${jobIdParam}`}
                      className={styles.optionCard}
                      onClick={onClose}
                    >
                      <strong><Mail size={16} /> Create Cover Letter for This Job</strong>
                      <span>Draft a role-specific cover letter for {job.company}.</span>
                    </Link>
                  </>
                )}

                <button
                  type="button"
                  className={styles.optionCard}
                  onClick={() => {setSelectedResumeId("");setSelectedLetterId("");setSelectedPortfolioSlug("");setUploadedFile(null);setStep("review");}}
                >
                  <strong><ExternalLink size={16} /> Continue to Official Application</strong>
                  <span>Review summary and open the official listing on {job.sourceName || job.company}.</span>
                </button>
              </div>
            </>
          )}

          {step === "existing" && (
            <div className={styles.sectionBox}>
              <h3>Select a saved Resume or CV</h3>
              {resumes.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
                  No saved Resumes yet. Create one for this job or upload a file.
                </p>
              ) : (
                resumes.map((r) => (
                  <div
                    key={r.id}
                    role="button" aria-pressed={selectedResumeId===r.id}
                    tabIndex={0}
                    className={`${styles.resumeRow} ${selectedResumeId === r.id ? styles.resumeRowSelected : ""}`}
                    onClick={() => {
                      setSelectedResumeId(r.id);
                      setUploadedFile(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.target===e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        setSelectedResumeId(r.id);
                        setUploadedFile(null);
                      }
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>{r.title || "Untitled Resume"}</strong>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {(r.kind || "resume").toUpperCase()} · {r.selectedTemplate || "classic-professional"}
                      </div>
                    </div>
                    <div onClick={e=>e.stopPropagation()} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {selectedResumeId === r.id && <Check size={16} />}
                      <Link href={"/candidate/"+(r.kind==="cv"?"cv":"resume")+"?print=1&id="+encodeURIComponent(r.id)} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>Preview</Link>
                      <DownloadPdf
                        doc={r}
                        type={r.kind === "cv" ? "cv" : "resume"}
                        candidateName={profile?.personalInfo?.fullName || ""}
                        label="PDF"
                        className={styles.secondaryBtn}
                      />
                    </div>
                  </div>
                ))
              )}


            </div>
          )}

          {step === "upload" && (
            <div className={styles.sectionBox}>
              <h3>Upload Resume (PDF, DOC, or DOCX · max 5 MB)</h3>
              <input type="file" accept=".pdf,.docx,.doc" onChange={handleFileChange} />
              {uploadError && <p style={{ color: "#dc2626", fontSize: 13, margin: 0 }}>{uploadError}</p>}
              {uploadedFile && (
                <p style={{ fontSize: 13, margin: 0 }}>
                  Selected: <strong>{uploadedFile.name}</strong> ({Math.round(uploadedFile.size / 1024)} KB)
                </p>
              )}
            </div>
          )}

          {(step==="existing" || step==="upload") && <div className={styles.sectionBox}>
              {portfolios.length > 0 && (
                <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                  <label htmlFor="sa-portfolio" style={{ fontSize: 13, fontWeight: 600 }}>
                    Optional Published Portfolio Link
                  </label>
                  <select
                    id="sa-portfolio"
                    value={selectedPortfolioSlug}
                    onChange={(e) => setSelectedPortfolioSlug(e.target.value)}
                    style={{ height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid var(--border-subtle)" }}
                  >
                    <option value="">None</option>
                    {portfolios.map((p) => (
                      <option key={p.id} value={p.publicSlug}>
                        {p.title} (/p/{p.publicSlug})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {letters.length > 0 && (
                <div style={{ display: "grid", gap: 6 }}>
                  <label htmlFor="sa-letter" style={{ fontSize: 13, fontWeight: 600 }}>
                    Optional Cover Letter
                  </label>
                  <select
                    id="sa-letter"
                    value={selectedLetterId}
                    onChange={(e) => setSelectedLetterId(e.target.value)}
                    style={{ height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid var(--border-subtle)" }}
                  >
                    <option value="">None</option>
                    {letters.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            {step==="upload" && uploadedFile && <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Save this file privately with my application and in Saved Documents</label>}
            <small>Next, review your profile and documents for {job.company}. You’ll attach files on the employer’s website.</small>
          </div>}

          {step === "review" && (
            <div className={styles.sectionBox}>
              <h3>Application Review</h3>
              <div style={{ fontSize: 13.5, display: "grid", gap: 6 }}>
                <div><strong>Position:</strong> {job.title}</div>
                <div><strong>Company:</strong> {job.company}</div>
                <div>
                  <strong>Resume:</strong>{" "}
                  {selectedResume ? selectedResume.title : uploadedFile ? uploadedFile.name : "Skipped (apply directly)"}
                </div>
                <div>
                  <strong>Official Destination:</strong>{" "}
                  {applyHref ? (
                    <span style={{ wordBreak: "break-all", color: "var(--accent-primary, #2563eb)" }}>
                      {applyHref}
                    </span>
                  ) : (
                    "Official portal link unavailable"
                  )}
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                Clicking below opens the official destination in a new tab so you can complete submission there. Your application status will be recorded as <strong>Application Opened</strong> (not Applied) until you confirm submission.
              </p>
            </div>
          )}
        </div>

        {failure && <p role="alert">{failure}</p>}
        <footer className={styles.footer}>
          {step !== "options" ? (
            <button type="button" className={styles.secondaryBtn} onClick={() => {setFailure("");setStep("options");}}>
              ← Back
            </button>
          ) : (
            <span />
          )}

          <div style={{ display: "flex", gap: 8 }}>
            {(step==="existing" || step==="upload") && (
              <button type="button" className={styles.primaryBtn}
                disabled={submitting || (step==="existing" ? !selectedResume : !uploadedFile || !consent)}
                onClick={()=>persistApplication({prepare:true})}>
                {submitting?"Saving…":"Next · Review application →"}
              </button>
            )}
            {step === "review" && (
              <>
                {member && <button
                  type="button"
                  className={styles.secondaryBtn}
                  disabled={submitting}
                  onClick={() => persistApplication({ openOfficial: false })}
                >
                  Save Application Progress
                </button>}
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={submitting || !applyHref}
                  onClick={() => persistApplication({ openOfficial: true })}
                >
                  <ExternalLink size={15} /> Continue to Official Application
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
