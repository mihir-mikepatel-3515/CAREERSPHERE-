
"use client";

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
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import styles from "../jobs/JobFinder.module.css";

const STAGES = [
  "Shortlisted",
  "Applied",
  "Under Review",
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

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      const app = getApplicationById(applicationId);
      setApplication(app);
      setNoteDraft(app?.notes || "");
      setInterviewDate(app?.interviewDate || "");
      setResumes(listResumes());
      setCoverLetters(listCoverLetters());
      setLoaded(true);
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
          <span className={styles.demoBadge}>
            LOCAL DEMO RECORD
          </span>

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
              {formatDate(application.appliedAt)}
            </span>

            <span>
              <BriefcaseBusiness size={16} />
              {application.employmentType || "Not specified"}
            </span>
          </div>

          <div className={styles.applicationDetailStatus}>
            <div>
              <span>Current tracking status</span>
              <strong>{application.status}</strong>
            </div>

            <div className={styles.jobCardLinks}>
              <select
                aria-label="Update application status"
                className={styles.statusSelect}
                value={
                  application.status === "Submitted"
                    ? "Applied"
                    : application.status === "Accepted"
                    ? "Offer"
                    : application.status || "Applied"
                }
                onChange={(event) => {
                  const res = updateApplicationStatus(application.id, event.target.value);
                  if (res.success) {
                    setApplication(res.application);
                  }
                }}
              >
                {STAGES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <Link
                href={`/candidate/resume?jobId=${encodeURIComponent(application.jobId)}`}
                className={styles.tailorLink}
              >
                <FileText size={14} /> Make CV
              </Link>

              <button
                type="button"
                className={styles.withdrawButton}
                onClick={() => {
                  if (window.confirm("Remove this local application tracking record?")) {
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
                  onChange={(e) => {
                    const chosen = resumes.find((r) => r.id === e.target.value);
                    const res = updateApplicationDetails(application.id, {
                      resume: chosen
                        ? { mode: "existing", resumeId: chosen.id, title: chosen.title }
                        : application.resume,
                    });
                    if (res.success) setApplication(res.application);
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
                  onChange={(e) => {
                    const chosen = coverLetters.find((c) => c.id === e.target.value);
                    const res = updateApplicationDetails(application.id, {
                      coverLetterId: chosen?.id || "",
                      coverLetterTitle: chosen?.title || "",
                    });
                    if (res.success) setApplication(res.application);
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
                  onChange={(e) => {
                    const val = e.target.value;
                    setInterviewDate(val);
                    const res = updateApplicationDetails(application.id, {
                      interviewDate: val,
                      noteEntry: val ? `Interview scheduled for ${val}.` : "",
                    });
                    if (res.success) setApplication(res.application);
                  }}
                />
              </label>
            </div>
          </div>

          <div className={styles.detailsSection}>
            <h3>Notes &amp; Follow-up</h3>
            <textarea
              rows={3}
              className={styles.notesTextarea}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Add recruiter contacts, interview topics, or follow-up reminders..."
            />
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 12 }}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => {
                  const res = updateApplicationDetails(application.id, {
                    notes: noteDraft,
                    noteEntry: noteDraft.trim() ? `Updated note: ${noteDraft.trim().slice(0, 80)}` : "",
                  });
                  if (res.success) {
                    setApplication(res.application);
                    setSavedNotice("Notes saved.");
                    setTimeout(() => setSavedNotice(""), 2000);
                  }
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

          <div className={styles.detailsSection}>
            <h3>Application timeline</h3>

            <div className={styles.applicationTimeline}>
              {(application.timeline || []).map((item, index) => (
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

          <div className={styles.demoWarning}>
            This record is stored locally in your browser. It is not
            proof that the employer received your application.
            Employer submission, interview updates and status
            synchronization require a backend and employer integration.
          </div>
        </article>
      </div>
    </div>
  );
}
