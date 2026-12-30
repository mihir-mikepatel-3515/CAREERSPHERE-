"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getCurrentMember } from "@/lib/memberAuth";
import { mergeApplications, linkedResume, nextAction } from "@/lib/jobs/application-history.mjs";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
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

function ApplicationActions({item,resumes}) {
  const doc = linkedResume(item,resumes);
  const reminder = nextAction(item);
  if (!doc && !reminder) return null;
  const params = doc && new URLSearchParams({id:doc.id,kind:doc.kind==="cv"?"cv":"resume",
    ...(doc.jobTarget?.jobId ? {jobId:doc.jobTarget.jobId} : {})});
  return <div className={styles.applicationMeta}>
    {reminder && <Link href={`/candidate/applications/${item.id}`}>{reminder}</Link>}
    {doc && <Link href={`/candidate/resume?${params}`}>Open {doc.title || "linked resume"}</Link>}
  </div>;
}

const PREPARATION=["Saved","Preparing Application","Ready to Apply","Application Opened"];
function displayStage(item){
  return normalizeStage(item.status)==="Started" ? item.preparationStage||"Preparing Application" : normalizeStage(item.status);
}
const STAGES = [
  ...PREPARATION,
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

const FILTER_OPTIONS = ["All", ...STAGES];

function normalizeStage(status) {
  const value = String(status || "applied").toLowerCase();
  if (["started","in progress","documents prepared","application opened","ready to apply","preparing application","saved"].includes(value)) return "Started";
  if (value === "accepted" || value === "offer") return "Offer";
  if (value === "interview") return "Interview";
  if (value === "rejected") return "Rejected";
  if (value === "withdrawn") return "Withdrawn";
  return "Applied";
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
  const [loadError, setLoadError] = useState(false);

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
    async function loadApplications() {
      const localApplications = getApplications();
      try {
        const member = getCurrentMember();
        if (member?.id) await migrateLegacyCandidateData(member.id);
        const response = await fetch("/api/jobs/applications", {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error("Applications unavailable.");
        const { applications: cloud } = await response.json();
        if (!Array.isArray(cloud)) throw new Error("Invalid response.");
        if (cancelled) return;
        // A local mirror can have a different ID from the matching cloud record.
        // Wait for cloud IDs before enabling edit and delete actions.
        setApplications(mergeApplications(cloud, localApplications));
        setResumes(listResumes());
        setCoverLetters(listCoverLetters());
        setLoaded(true);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    }
    void loadApplications();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (filter === "All") return applications;
    return applications.filter((item) => displayStage(item) === filter);
  }, [applications, filter]);

  const counts = useMemo(
    () => ({
      total: applications.length,
      active: applications.filter((item) =>
        ["Started", "Applied"].includes(normalizeStage(item.status))
      ).length,
      interview: applications.filter(
        (item) => normalizeStage(item.status) === "Interview"
      ).length,
      offer: applications.filter((item) => normalizeStage(item.status) === "Offer")
        .length,
    }),
    [applications]
  );

  async function handleStatusChange(id, nextStatus) {
    const application = applications.find((item) => item.id === id);
    const confirmingSubmission =
      normalizeStage(application?.status) === "Started" && !PREPARATION.includes(nextStatus);
    if (confirmingSubmission && !window.confirm("Have you submitted this application on the employer website?")) {
      return;
    }

    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      try {
        const response = await fetch(`/api/jobs/applications/${id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...(PREPARATION.includes(nextStatus)?{preparationStage:nextStatus}:{status:nextStatus.toLowerCase()}),
            ...(confirmingSubmission ? { confirmedExternalSubmission: true } : {}),
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Unable to update application status.");
        setApplications((current) => current.map((item) => item.id === id ? payload.application : item));
        toast.success(`Status updated to ${nextStatus}.`);
      } catch (error) { toast.error(error.message || "Unable to update application status."); }
      return;
    }
    const result = updateApplicationStatus(id, nextStatus);
    if (result.success) setApplications(result.applications);
  }

  async function handleDelete(id) {
    if (!window.confirm("Remove this application tracking record?")) {
      return;
    }
    const existing = applications.find((item) => item.id === id);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      try {
        const response = await fetch(`/api/jobs/applications/${id}`, { method: "DELETE" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Unable to remove application.");
        setApplications((current) => current.filter((item) => item.id !== id));
        if (existing?.jobId) {
          getApplications().filter((item) => String(item.jobId) === String(existing.jobId)).forEach((item) => deleteApplication(item.id));
        }
        toast.info("Application record removed.");
      } catch (error) { toast.error(error.message || "Unable to remove application."); }
    } else {
      const result = deleteApplication(id);
      if (result.success) {
        setApplications(result.applications);
        toast.info("Application record removed.");
      }
    }
  }

  async function handleAddManual(event) {
    event.preventDefault();
    if (!newForm.jobTitle.trim() || !newForm.company.trim()) return;

    const chosenResume = resumes.find((r) => r.id === newForm.resumeId);
    const chosenLetter = coverLetters.find((c) => c.id === newForm.coverLetterId);

    const jobId = `MANUAL-${Date.now()}`;
    try {
      const response = await fetch("/api/jobs/applications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          manual: true,
          jobId,
          jobSnapshot: {
            title: newForm.jobTitle.trim(),
            company: newForm.company.trim(),
            location: newForm.location.trim() || "Not specified",
            sourceName: "Manual entry",
            sourceUrl: "",
            employmentType: newForm.employmentType,
          },
          resumeId: chosenResume?.id || "",
          coverLetter: chosenLetter?.body || "",
          status: newForm.status.toLowerCase(),
          interviewAt: newForm.interviewDate ? new Date(`${newForm.interviewDate}T12:00:00`).toISOString() : null,
          notes: newForm.notes.trim(),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to add application.");
      saveApplication({ jobId, jobTitle: newForm.jobTitle.trim(), company: newForm.company.trim(), location: newForm.location.trim() || "Not specified", employmentType: newForm.employmentType, status: newForm.status, interviewDate: newForm.interviewDate, notes: newForm.notes.trim(), source: "MANUAL_ENTRY" });
      setApplications((current) => [payload.application, ...current]);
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
    } catch (error) { toast.error(error.message || "Unable to add application."); }
  }

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          {loadError ? (
            <div role="alert">
              <p>Unable to load your applications.</p>
              <button type="button" className={styles.secondaryButton} onClick={() => window.location.reload()}>
                Retry
              </button>
            </div>
          ) : <p role="status">Loading your applications...</p>}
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
              Track each role from the first application to an offer.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {applications.length > 0 && <div className={styles.viewToggle} role="group" aria-label="View mode">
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
            </div>}

            <Link href="/candidate/interview" className={styles.secondaryButton}>
              Interview Prep
            </Link>

            <button
              type="button"
              className={applications.length ? styles.primaryButton : styles.secondaryButton}
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={15} /> Add Application
            </button>
          </div>
        </div>

        {applications.length > 0 && <div className={styles.applicationStats}>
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
        </div>}

        {applications.length > 0 && viewMode === "list" && (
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

        {applications.length > 0 && viewMode === "kanban" ? (
          <div className={styles.kanbanBoard}>
            {STAGES.map((stage) => {
              const colItems = applications.filter(
                (item) => displayStage(item) === stage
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
                          <ApplicationActions item={app} resumes={resumes}/>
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
                            value={displayStage(app)}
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
                : "Track your applications"}
            </h3>
            <p>
              {applications.length
                ? "Select another stage or switch to Kanban Board view."
                : "Start with a role that fits your skills."}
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
                  <ApplicationActions item={application} resumes={resumes}/>

                  <div className={styles.applicationMeta}>
                    <span>
                      <MapPin size={14} />
                      {application.location}
                    </span>
                    <span>
                      <CalendarDays size={14} />
                      {normalizeStage(application.status) === "Started" ? "Started" : "Applied"}{" "}
                      {formatDate(
                        normalizeStage(application.status) === "Started"
                          ? application.startedAt || application.createdAt
                          : application.appliedAt
                      )}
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
                    value={displayStage(application)}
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
                    href={`/candidate/cv?jobId=${encodeURIComponent(application.jobId)}`}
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
          Opening a listing does not confirm submission. Update your status after applying on the employer site.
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
                <VoiceInput multiline ariaLabel="Voice Input for application notes">
                  <textarea
                    rows={3}
                    value={newForm.notes}
                    onChange={(e) => setNewForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Key requirements, referral contact, next follow-up..."
                  />
                </VoiceInput>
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
