
"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  BriefcaseBusiness,
  ClipboardList,
  UserRound,
  Mail,
  Phone,
  FileText,
  Trash2,
} from "lucide-react";

import {
  deleteApplication,
  getApplicationById,
  updateApplicationDetails,
  updateApplicationStatus,
} from "@/lib/storage";
import { getCurrentMember } from "@/lib/memberAuth";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import styles from "../jobs/JobFinder.module.css";

const STAGES = [
  "Started",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizedStatus(status) {
  const value = String(status || "applied").toLowerCase();
  if (value === "started") return "Started";
  if (value === "accepted" || value === "offer") return "Offer";
  if (value === "interview") return "Interview";
  if (value === "rejected") return "Rejected";
  if (value === "withdrawn") return "Withdrawn";
  return "Applied";
}

function isApplicationUuid(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id || ""));
}

export default function ApplicationDetailsPage({
  applicationId,
}) {
  const router = useRouter();
  const [application, setApplication] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  async function saveRemotePatch(patch) {
    const response = await fetch(`/api/jobs/applications/${encodeURIComponent(application.id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "Unable to save application changes.");
    setApplication(payload.application);
    return payload.application;
  }

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      const local = getApplicationById(applicationId);
      if (local) {
        setApplication(local);
        setNoteDraft(local.notes || "");
        setInterviewDate(local.interviewDate || "");
      }
      setResumes(listResumes());
      setCoverLetters(listCoverLetters());
      setLoaded(true);
      const member = getCurrentMember();
      if (member?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)) {
        migrateLegacyCandidateData(member.id).finally(() => fetch(`/api/jobs/applications/${encodeURIComponent(applicationId)}`, { cache: "no-store" })
          .then((response) => response.ok ? response.json() : null)
          .then((payload) => {
            if (cancelled || !payload?.application) return;
            setApplication(payload.application);
            setNoteDraft(payload.application.notes || "");
            setInterviewDate(payload.application.interviewDate ? new Date(payload.application.interviewDate).toISOString().slice(0, 10) : "");
          })
          .catch(() => {}));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          Loading application...
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyState}>
            <div>
              <ClipboardList size={28} />
            </div>

            <h3>Application not found</h3>

            <p>
              This record may not exist in this browser or
              may belong to another member session.
            </p>

            <Link
              href="/candidate/applications"
              className={styles.primaryButton}
            >
              Back to applications
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const applicant = application.applicant || {};
  const safeSourceUrl = getSafeHttpUrl(application.sourceUrl || "");

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link
          href="/candidate/applications"
          className={styles.backLink}
        >
          <ArrowLeft size={17} />
          Back to applications
        </Link>

        <article className={styles.detailsCard}>
          <span className={styles.demoBadge}>{isApplicationUuid(application.id) ? "SUPABASE APPLICATION" : "LOCAL RECORD"}</span>

          <h1 className={styles.detailsTitle}>
            {application.jobTitle}
          </h1>

          <h2 className={styles.detailsCompany}>
            {application.company}
          </h2>

          <div className={styles.detailsMeta}>
            <span>
              <MapPin size={16} />
              {application.location}
            </span>

            <span>
              <CalendarDays size={16} />
              {formatDate(
                normalizedStatus(application.status) === "Started"
                  ? application.startedAt || application.createdAt
                  : application.appliedAt
              )}
            </span>

            <span>
              <BriefcaseBusiness size={16} />
              {application.employmentType || "Not specified"}
            </span>
          </div>

          <div className={styles.applicationDetailStatus}>
            <div>
              <span>Current tracking status</span>
              <strong>{normalizedStatus(application.status)}</strong>
            </div>

            <div className={styles.jobCardLinks}>
              <select
                aria-label="Update application status"
                className={styles.statusSelect}
                value={normalizedStatus(application.status)}
                onChange={async (event) => {
                  const status = event.target.value;
                  const confirmingSubmission =
                    normalizedStatus(application.status) === "Started" && status !== "Started";
                  if (confirmingSubmission && !window.confirm("Have you submitted this application on the employer website?")) {
                    return;
                  }
                  try {
                    if (isApplicationUuid(application.id)) {
                      await saveRemotePatch({
                        status: status.toLowerCase(),
                        ...(confirmingSubmission ? { confirmedExternalSubmission: true } : {}),
                      });
                    }
                    else {
                      const res = updateApplicationStatus(application.id, status);
                      if (res.success) setApplication(res.application);
                    }
                  } catch (error) { setSavedNotice(error.message || "Unable to update status."); }
                }}
              >
                {STAGES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              {application.jobId && <Link href={`/candidate/resume?jobId=${encodeURIComponent(application.jobId)}`} className={styles.tailorLink}><FileText size={14} /> Make CV</Link>}
              {application.resumeFile && isApplicationUuid(application.id) && <a href={`/api/jobs/applications/${application.id}/resume`} target="_blank" rel="noopener noreferrer" className={styles.tailorLink}><FileText size={14} /> Download Resume</a>}

              <button
                type="button"
                className={styles.withdrawButton}
                onClick={() => {
                    if (!window.confirm("Remove this application tracking record?")) return;
                    if (isApplicationUuid(application.id)) {
                      fetch(`/api/jobs/applications/${application.id}`, { method: "DELETE" }).then((response) => {
                        if (response.ok) router.push("/candidate/applications");
                        else setSavedNotice("Unable to remove this application.");
                      });
                    } else {
                      deleteApplication(application.id);
                      router.push("/candidate/applications");
                    }
                }}
              >
                <Trash2 size={14} /> Remove
              </button>
            </div>
          </div>

          <div className={styles.detailsSection}>
            <h3>
              <ClipboardList size={18} />
              Application reference
            </h3>

            <p>{application.id}</p>
            {safeSourceUrl && (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.tailorLink}
              >
                Continue on {application.sourceName || "the source website"}
              </a>
            )}
          </div>

          <div className={styles.detailsSection}>
            <h3>
              <UserRound size={18} />
              Applicant information
            </h3>

            <div className={styles.applicantDetails}>
              <p>
                <strong>Name:</strong>{" "}
                {applicant.fullName || "Not recorded"}
              </p>

              <p>
                <Mail size={15} />
                {applicant.email || "Not recorded"}
              </p>

              <p>
                <Phone size={15} />
                {applicant.phone || "Not recorded"}
              </p>
            </div>
          </div>

          <div className={styles.detailsSection}>
            <h3>
              <FileText size={18} />
              Connected Documents &amp; Interview Schedule
            </h3>

            <div className={styles.applicantDetails}>
              <label>
                <span>Resume Version</span>
                <select
                  className={styles.statusSelect}
                  value={application.resume?.resumeId || ""}
                  onChange={async (e) => {
                    const chosen = resumes.find((r) => r.id === e.target.value);
                    try {
                      if (isApplicationUuid(application.id)) await saveRemotePatch({ resumeId: chosen?.id || "", resumeFile: "" });
                      else {
                        const res = updateApplicationDetails(application.id, { resume: chosen ? { mode: "existing", resumeId: chosen.id, title: chosen.title } : application.resume });
                        if (res.success) setApplication(res.application);
                      }
                    } catch (error) { setSavedNotice(error.message || "Unable to update resume."); }
                  }}
                >
                  <option value="">
                    {application.resume?.fileName
                      ? `Uploaded: ${application.resume.fileName}`
                      : "Select saved resume..."}
                  </option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Cover Letter</span>
                <select
                  className={styles.statusSelect}
                  value={application.coverLetterId || ""}
                  onChange={async (e) => {
                    const chosen = coverLetters.find((c) => c.id === e.target.value);
                    const text = chosen ? [chosen.salutation, chosen.opening, chosen.body, chosen.closing, chosen.signOff].filter(Boolean).join("\n\n") : "";
                    try {
                      if (isApplicationUuid(application.id)) await saveRemotePatch({ coverLetterId: chosen?.id || "", coverLetter: text });
                      else {
                        const res = updateApplicationDetails(application.id, { coverLetterId: chosen?.id || "", coverLetterTitle: chosen?.title || "", coverLetter: text });
                        if (res.success) setApplication(res.application);
                      }
                    } catch (error) { setSavedNotice(error.message || "Unable to update cover letter."); }
                  }}
                >
                  <option value="">None connected</option>
                  {coverLetters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Interview Date</span>
                <input
                  type="date"
                  className={styles.statusSelect}
                  value={interviewDate}
                  onChange={async (e) => {
                    const val = e.target.value;
                    setInterviewDate(val);
                    try {
                      if (isApplicationUuid(application.id)) await saveRemotePatch({ interviewAt: val ? new Date(`${val}T12:00:00`).toISOString() : null });
                      else {
                        const res = updateApplicationDetails(application.id, { interviewDate: val, noteEntry: val ? `Interview scheduled for ${val}.` : "" });
                        if (res.success) setApplication(res.application);
                      }
                    } catch (error) { setSavedNotice(error.message || "Unable to save interview date."); }
                  }}
                />
              </label>
            </div>
          </div>

          <div className={styles.detailsSection}>
            <h3>Notes &amp; Follow-up</h3>
            {application.portfolioUrl && <a href={getSafeHttpUrl(application.portfolioUrl)} rel="noopener noreferrer" target="_blank">Attached portfolio</a>}
            {isApplicationUuid(application.id) && <label>Follow up on
              <input type="date" value={application.followUp || ""} onChange={event=>setApplication({...application,followUp:event.target.value})}/>
            </label>}
            <VoiceInput multiline ariaLabel="Voice Input for application notes">
              <textarea
                rows={3}
                className={styles.notesTextarea}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add recruiter contacts, interview topics, or follow-up reminders..."
              />
            </VoiceInput>
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12 }}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={async () => {
                  try {
                    if (isApplicationUuid(application.id)) await saveRemotePatch({ notes: noteDraft, followUp: application.followUp || null });
                    else {
                      const res = updateApplicationDetails(application.id, { notes: noteDraft, noteEntry: noteDraft.trim() ? `Updated note: ${noteDraft.trim().slice(0, 80)}` : "" });
                      if (!res.success) throw new Error(res.message || "Unable to save notes.");
                      setApplication(res.application);
                    }
                    setSavedNotice("Notes saved.");
                    setTimeout(() => setSavedNotice(""), 2000);
                  } catch (error) { setSavedNotice(error.message || "Unable to save notes."); }
                }}
              >
                Save Notes
              </button>
              {savedNotice && <span className={styles.applicationMessage}>{savedNotice}</span>}
            </div>
          </div>

          {application.coverLetter && (
            <div className={styles.detailsSection}>
              <h3>
                <FileText size={18} />
                Cover letter / Introduction
              </h3>

              <p className={styles.applicationCoverLetter}>
                {application.coverLetter}
              </p>
            </div>
          )}

          {application.packages?.length > 0 && (
            <section className={styles.detailsSection}>
              <h3>Application packages</h3>
              <p>Each version records your document selections and cover letter at the time of saving.</p>
              {application.packages.map(item => (
                <details key={item.revision} style={{borderTop:"1px solid var(--border-subtle)",paddingBlock:12}}>
                  <summary style={{cursor:"pointer",fontWeight:600}}>
                    Version {item.revision} · {new Date(item.preparedAt).toLocaleString()}
                  </summary>
                  <p>{item.uploaded ? "Uploaded résumé" : resumes.find(doc => doc.id === item.resumeId)?.title ||
                    (item.resumeId ? "Saved document · " + item.resumeId : "No document attached")}</p>
                  {item.letter && <p className={styles.applicationCoverLetter}>{item.letter}</p>}
                  {item.portfolio && <p><a href={item.portfolio} rel="noopener noreferrer" target="_blank">Portfolio</a></p>}
                  {item.source && <p><a href={item.source} rel="noopener noreferrer" target="_blank">Original listing</a></p>}
                </details>
              ))}
            </section>
          )}

          <div className={styles.detailsSection}>
            <h3>Application timeline</h3>

            <div className={styles.applicationTimeline}>
              {(application.timeline?.length ? application.timeline : [{ status: normalizedStatus(application.status), date: normalizedStatus(application.status) === "Started" ? application.startedAt || application.createdAt : application.appliedAt, note: "Application saved to your CareerSphere Job Tracker." }]).map((item, index) => (
                <div
                  className={styles.timelineItem}
                  key={`${item.status}-${index}`}
                >
                  <span className={styles.timelineDot} />

                  <div>
                    <strong>{item.status}</strong>
                    <p>{item.note}</p>
                    <small>{formatDate(item.date)}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.demoWarning}>This tracker record is saved to your CareerSphere account. Employer submission still happens on the source website; CareerSphere does not receive employer status updates automatically.</div>
        </article>
      </div>
    </div>
  );
}
