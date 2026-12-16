"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  Columns3,
  FileText,
  List,
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import {
  deleteApplication,
  getApplications,
  saveApplication,
  updateApplicationStatus,
} from "@/lib/storage";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import { useToast } from "@/context/ToastContext";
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

const FILTER_OPTIONS = ["All", ...STAGES];

function normalizeStage(status) {
  if (status === "Submitted") return "Applied";
  if (status === "Accepted") return "Offer";
  return status || "Applied";
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ApplicationsPage() {
  const toast = useToast();
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [filter, setFilter] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalFullscreen, setAddModalFullscreen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [newForm, setNewForm] = useState({
    jobTitle: "",
    company: "",
    location: "",
    employmentType: "Full-time",
    status: "Applied",
    resumeId: "",
    coverLetterId: "",
    interviewDate: "",
    notes: "",
  });

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setApplications(getApplications());
      setResumes(listResumes());
      setCoverLetters(listCoverLetters());
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (filter === "All") return applications;
    return applications.filter((item) => normalizeStage(item.status) === filter);
  }, [applications, filter]);

  const counts = useMemo(
    () => ({
      total: applications.length,
      active: applications.filter((item) =>
        ["Shortlisted", "Applied", "Under Review"].includes(normalizeStage(item.status))
      ).length,
      interview: applications.filter(
        (item) => normalizeStage(item.status) === "Interview"
      ).length,
      offer: applications.filter((item) => normalizeStage(item.status) === "Offer")
        .length,
    }),
    [applications]
  );

  function handleStatusChange(id, nextStatus) {
    const result = updateApplicationStatus(id, nextStatus);
    if (result.success) {
      setApplications(result.applications);
      toast.success(`Status updated to ${nextStatus}.`);
    }
  }

  function handleDelete(id) {
    if (!window.confirm("Remove this application tracking record?")) {
      return;
    }
    const result = deleteApplication(id);
    if (result.success) {
      setApplications(result.applications);
      toast.info("Application record removed.");
    }
  }

  function handleAddManual(event) {
    event.preventDefault();
    if (!newForm.jobTitle.trim() || !newForm.company.trim()) return;

    const chosenResume = resumes.find((r) => r.id === newForm.resumeId);
    const chosenLetter = coverLetters.find((c) => c.id === newForm.coverLetterId);

    const res = saveApplication({
      jobId: `MANUAL-${Date.now()}`,
      jobTitle: newForm.jobTitle.trim(),
      company: newForm.company.trim(),
      location: newForm.location.trim() || "Not specified",
      employmentType: newForm.employmentType,
      status: newForm.status,
      interviewDate: newForm.interviewDate,
      notes: newForm.notes.trim(),
      source: "MANUAL_ENTRY",
      resume: chosenResume
        ? { mode: "existing", resumeId: chosenResume.id, title: chosenResume.title }
        : null,
      coverLetterId: chosenLetter?.id || "",
      coverLetterTitle: chosenLetter?.title || "",
    });

    if (res.success) {
      setApplications(res.applications);
      setShowAddModal(false);
      toast.success(`Added "${newForm.jobTitle.trim()}" to Job Tracker.`);
      setNewForm({
        jobTitle: "",
        company: "",
        location: "",
        employmentType: "Full-time",
        status: "Applied",
        resumeId: "",
        coverLetterId: "",
        interviewDate: "",
        notes: "",
      });
    }
  }

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p>Loading your applications...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.resultsHeader}>
          <div>
            <span className={styles.eyebrow}>CANDIDATE WORKSPACE · JOB TRACKER</span>
            <h2>My Job Applications</h2>
            <p>
              Track applications, switch between List &amp; Kanban stages, connect resumes, and save interview notes.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div className={styles.viewToggle} role="group" aria-label="View mode">
              <button
                type="button"
                className={viewMode === "list" ? styles.viewToggleActive : ""}
                onClick={() => setViewMode("list")}
              >
                <List size={15} /> List
              </button>
              <button
                type="button"
                className={viewMode === "kanban" ? styles.viewToggleActive : ""}
                onClick={() => setViewMode("kanban")}
              >
                <Columns3 size={15} /> Kanban Board
              </button>
            </div>

            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={15} /> Add Application
            </button>
          </div>
        </div>

        <div className={styles.applicationStats}>
          <div>
            <strong>{counts.total}</strong>
            <span>Total tracked</span>
          </div>
          <div>
            <strong>{counts.active}</strong>
            <span>Active / Under review</span>
          </div>
          <div>
            <strong>{counts.interview}</strong>
            <span>Interviews</span>
          </div>
          <div>
            <strong>{counts.offer}</strong>
            <span>Offers</span>
          </div>
        </div>

        {viewMode === "list" && (
          <div className={styles.applicationFilters}>
            {FILTER_OPTIONS.map((status) => (
              <button
                type="button"
                key={status}
                onClick={() => setFilter(status)}
                className={filter === status ? styles.applicationFilterActive : ""}
              >
                {status}
                {status === "All" && <span> ({counts.total})</span>}
              </button>
            ))}
          </div>
        )}

        {viewMode === "kanban" ? (
          <div className={styles.kanbanBoard}>
            {STAGES.map((stage) => {
              const colItems = applications.filter(
                (item) => normalizeStage(item.status) === stage
              );
              return (
                <section className={styles.kanbanColumn} key={stage}>
                  <header className={styles.kanbanColHead}>
                    <strong>{stage}</strong>
                    <span>{colItems.length}</span>
                  </header>

                  <div className={styles.kanbanCards}>
                    {colItems.length === 0 ? (
                      <p className={styles.kanbanEmpty}>No records</p>
                    ) : (
                      colItems.map((app) => (
                        <article className={styles.kanbanCard} key={app.id}>
                          <h4>{app.jobTitle}</h4>
                          <p>{app.company}</p>
                          {app.resume && (
                            <small className={styles.kanbanTag}>
                              CV: {app.resume.title || app.resume.fileName}
                            </small>
                          )}
                          {app.interviewDate && (
                            <small className={styles.kanbanTag}>
                              Interview: {app.interviewDate}
                            </small>
                          )}
                          <select
                            aria-label={`Move ${app.jobTitle} to stage`}
                            className={styles.statusSelect}
                            value={normalizeStage(app.status)}
                            onChange={(e) => handleStatusChange(app.id, e.target.value)}
                          >
                            {STAGES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <div className={styles.kanbanCardActions}>
                            <Link href={`/candidate/applications/${app.id}`}>
                              Details →
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(app.id)}
                              aria-label="Remove"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <div>
              <ClipboardList size={28} />
            </div>
            <h3>
              {applications.length
                ? "No applications in this stage"
                : "No applications tracked yet"}
            </h3>
            <p>
              {applications.length
                ? "Select another stage or switch to Kanban Board view."
                : "Apply to CareerSphere listings or add external applications manually."}
            </p>
            <Link href="/candidate/jobs" className={styles.primaryButton}>
              Browse jobs
            </Link>
          </div>
        ) : (
          <div className={styles.applicationList}>
            {filtered.map((application) => (
              <article className={styles.applicationCard} key={application.id}>
                <div className={styles.companyLogo}>
                  {application.company?.charAt(0)?.toUpperCase() || "C"}
                </div>

                <div className={styles.applicationInfo}>
                  <h3>{application.jobTitle}</h3>
                  <p>{application.company}</p>

                  <div className={styles.applicationMeta}>
                    <span>
                      <MapPin size={14} />
                      {application.location}
                    </span>
                    <span>
                      <CalendarDays size={14} />
                      Applied {formatDate(application.appliedAt)}
                    </span>
                    <span>
                      <BriefcaseBusiness size={14} />
                      {application.employmentType || "Not specified"}
                    </span>
                    {application.resume && (
                      <span>
                        <FileText size={14} />
                        {application.resume.title || application.resume.fileName}
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.applicationActions}>
                  <select
                    aria-label={`Update status for ${application.jobTitle}`}
                    className={styles.statusSelect}
                    value={normalizeStage(application.status)}
                    onChange={(event) =>
                      handleStatusChange(application.id, event.target.value)
                    }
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

                  <Link
                    href={`/candidate/applications/${application.id}`}
                    className={styles.detailsLink}
                  >
                    Details <ArrowRight size={15} />
                  </Link>

                  <button
                    type="button"
                    className={styles.withdrawButton}
                    onClick={() => handleDelete(application.id)}
                    aria-label={`Delete application for ${application.jobTitle}`}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className={styles.disclaimer}>
          Application records are stored locally in your CareerSphere browser storage.
        </p>
      </div>

      {showAddModal && (
        <div
          className={styles.applyModalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              if (addModalFullscreen) {
                setAddModalFullscreen(false);
              } else {
                setShowAddModal(false);
              }
            }
          }}
        >
          <section
            className={`${styles.applyModal} ${addModalFullscreen ? "cs-modal-fullscreen" : ""}`}
            role="dialog"
            aria-modal="true"
          >
            <header className={styles.applyModalHeader}>
              <div>
                <span className={styles.eyebrow}>ADD TO TRACKER</span>
                <h2>Add Manual / External Application</h2>
              </div>
              <div className="cs-modal-header-actions">
                <button
                  type="button"
                  onClick={() => setAddModalFullscreen((v) => !v)}
                  aria-label={addModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                  title={addModalFullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
                >
                  {addModalFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddModalFullscreen(false);
                    setShowAddModal(false);
                  }}
                  aria-label="Close"
                  title="Close"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            <form onSubmit={handleAddManual} className={styles.applyForm}>
              <label>
                Job Title *
                <input
                  required
                  value={newForm.jobTitle}
                  onChange={(e) => setNewForm((f) => ({ ...f, jobTitle: e.target.value }))}
                  placeholder="e.g. Frontend Engineer"
                />
              </label>

              <label>
                Company Name *
                <input
                  required
                  value={newForm.company}
                  onChange={(e) => setNewForm((f) => ({ ...f, company: e.target.value }))}
                  placeholder="e.g. Northstar Tech"
                />
              </label>

              <label>
                Location
                <input
                  value={newForm.location}
                  onChange={(e) => setNewForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="e.g. Remote / Ahmedabad"
                />
              </label>

              <label>
                Stage
                <select
                  value={newForm.status}
                  onChange={(e) => setNewForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              {resumes.length > 0 && (
                <label>
                  Connected Resume Version
                  <select
                    value={newForm.resumeId}
                    onChange={(e) => setNewForm((f) => ({ ...f, resumeId: e.target.value }))}
                  >
                    <option value="">None</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {coverLetters.length > 0 && (
                <label>
                  Connected Cover Letter
                  <select
                    value={newForm.coverLetterId}
                    onChange={(e) => setNewForm((f) => ({ ...f, coverLetterId: e.target.value }))}
                  >
                    <option value="">None</option>
                    {coverLetters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                Interview Date (optional)
                <input
                  type="date"
                  value={newForm.interviewDate}
                  onChange={(e) => setNewForm((f) => ({ ...f, interviewDate: e.target.value }))}
                />
              </label>

              <label>
                Notes
                <textarea
                  rows={3}
                  value={newForm.notes}
                  onChange={(e) => setNewForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Key requirements, referral contact, next follow-up..."
                />
              </label>

              <button type="submit" className={styles.primaryButton}>
                Save Application Record
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
