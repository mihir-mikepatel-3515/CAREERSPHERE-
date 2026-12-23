"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Bookmark,
  Settings,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
import { completedCount } from "@/lib/jobs/completion.mjs";
import DownloadPdf from "./DownloadPdf";
import Navbar from "../components/layout/Navbar";
import DeferredPreview from "../components/resume/DeferredPreview";
import { duplicateResumeVersion, deleteResumeVersion, listResumes } from "@/services/resumeService";
import { getApplications, updateApplicationStatus } from "@/lib/storage";
import { getProfileData, getProfileCompletionDetails, getUnlockThresholds } from "@/lib/profileManager";
import { getCurrentMember } from "@/lib/memberAuth";
import { forPrint } from "./document.mjs";
import { useAuth } from "@/context/AuthContext";
import DashboardChat, { ReviewContext } from "./DashboardChat";
import s from "./Focus.module.css";

const navigation = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["resume", "Resume Builder", FileText],
  ["cv", "CV Builder", GraduationCap],
  ["jobs", "Jobs", BriefcaseBusiness],
  ["saved-jobs", "Saved Jobs", Bookmark],
  ["settings", "Settings", Settings],
];

function formatDate(value) {
  if (!value) return "Recently saved";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Recently saved";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function BuilderGate({ section, children }) {
  const [details, setDetails] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    function refresh() { setDetails(getProfileCompletionDetails()); }
    refresh();
    window.addEventListener("careersphere-profile-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("careersphere-profile-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const thresholds = getUnlockThresholds();
  const minimum = section === "portfolio" ? thresholds.portfolio : thresholds.resume;
  const locked = details && details.percentage < minimum;
  useEffect(() => {
    if (locked) dialog.current?.showModal();
  }, [locked]);
  if (!details) return <p role="status">Checking profile completion…</p>;
  if (!locked) return children;
  return (
    <>
      <button className={s.primary} onClick={() => dialog.current.showModal()}>View profile requirements</button>
      <dialog ref={dialog} className={s.gate} aria-labelledby="completion-title">
        <h2 id="completion-title">Please complete at least {minimum}% of your profile to continue.</h2>
        <p>Your profile is {details.percentage}% complete. You can add the following details.</p>
        <ul>{details.incompleteSections.slice(0, 4).map(({ label }) => <li key={label}>{label}</li>)}</ul>
        <Link className={s.primary} href="/candidate/profile">Complete Profile</Link>{" "}
        <Link href="/candidate/dashboard">Dashboard</Link>
      </dialog>
    </>
  );
}

export function Workspace({ children }) {
  const { currentUser } = useAuth();
  return <MemberWorkspace key={currentUser?.id}>{children}</MemberWorkspace>;
}

function ProfileReview({ pending, children }) {
  const [approved, setApproved] = useState(false);
  if (pending) {
    return (
      <div className={s.wrap}>
        <DashboardChat reviewing onProfileUpdated={() => setApproved(true)} />
      </div>
    );
  }
  return (
    <>
      {approved && <p className={s.box} role="status">Approved details saved to your Master Profile.</p>}
      {children}
    </>
  );
}

function MemberWorkspace({ children }) {
  const review = useState([]);
  const conversation = useState([]);
  const [proposals] = review;
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    document
      .querySelector('[aria-label="Candidate workspace"] [aria-current]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  return (
    <div className={s.shell}>
      <Navbar />
      <div className={s.body}>
        <label className={s.mobileNav}>
          Go to
          <select
            value={path.split("/")[2]}
            onChange={(event) => router.push("/candidate/" + event.target.value)}
          >
            {!navigation.some(([id]) => id === path.split("/")[2]) && (
              <option value={path.split("/")[2]}>Current page</option>
            )}
            {navigation.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Candidate workspace" className={s.nav}>
          {navigation.map(([id, label, Icon]) => (
            <Link
              key={id}
              href={"/candidate/" + id}
              aria-current={path.split("/")[2] === id ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <main className={s.scroll} key={path}>
          <ReviewContext.Provider value={[...review, ...conversation]}>
            {path === "/candidate/profile" ? (
              <ProfileReview pending={proposals.length > 0}>{children}</ProfileReview>
            ) : ["resume", "cv", "portfolio"].includes(path.split("/")[2]) ? (
              <BuilderGate section={path.split("/")[2]}>{children}</BuilderGate>
            ) : children}
          </ReviewContext.Provider>
        </main>
      </div>
    </div>
  );
}

const APPLICATION_STATUS_OPTIONS = [
  "Saved",
  "Documents prepared",
  "Application website opened",
  "Applied — user confirmed",
  "Interview — user updated",
  "Rejected — user updated",
  "Offer received — user updated",
];

export default function Library() {
  const [docs, setDocs] = useState(null);
  const [apps, setApps] = useState([]);
  const [displayName, setDisplayName] = useState("");
  const [profile, setProfile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const dialogRef = useRef(null);

  const refresh = useCallback(() => {
    const member = getCurrentMember();
    const p = getProfileData();
    setProfile(p);
    setDisplayName(p?.personalInfo?.fullName || member?.name || "Candidate");
    if (member?.id) {
      setDocs(
        listResumes()
          .slice()
          .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
      );
      setApps(getApplications());
    } else {
      setDocs([]);
      setApps([]);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("careersphere-profile-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("careersphere-profile-updated", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (previewDoc && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [previewDoc]);

  function docHref(doc, extra = "") {
    const isCv = doc.kind === "cv" || doc.resumeFormat === "academic-cv";
    return `/candidate/${isCv ? "cv" : "resume"}?id=${encodeURIComponent(doc.id)}${extra}`;
  }

  function handleDelete(id) {
    deleteResumeVersion(id);
    setConfirmDeleteId("");
    refresh();
  }

  return (
    <div className={s.wrap}>
      <div>
        <h1>Welcome back{displayName ? `, ${displayName}` : ""}</h1>
        <p style={{ marginTop: 4 }}>
          Use the AI assistant to update your details, create a Resume or CV, and manage your saved documents below.
        </p>
      </div>

      <DashboardChat onProfileUpdated={refresh} returning={Boolean(profile?.updatedAt)} />
      <div className={s.actions} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
        <Link href="/candidate/resume" className={s.primary}>
          <FileText size={20} /> Create Resume →
        </Link>
        <Link href="/candidate/cv">
          <GraduationCap size={20} /> Create CV →
        </Link>
        <Link href="/candidate/jobs">
          <BriefcaseBusiness size={20} /> Find Jobs →
        </Link>
      </div>

      <p><Link href="/candidate/profile">My profile {profile && `· ${getProfileCompletionDetails(profile).percentage}% complete`}</Link> · <Link href="/candidate/cover-letters">Cover Letter Builder</Link> · <Link href="/candidate/portfolio">Portfolio Builder</Link></p>

      <section id="my-documents" className={s.box} aria-label="My Documents">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>My Documents</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/candidate/resume" className={s.line} style={{ padding: "6px 12px", fontSize: 13 }}>
              + New Resume
            </Link>
            <Link href="/candidate/cv" className={s.line} style={{ padding: "6px 12px", fontSize: 13 }}>
              + New CV
            </Link>
          </div>
        </div>

        {!docs ? (
          <p>Loading documents…</p>
        ) : !docs.length ? (
          <div style={{ display: "grid", gap: 10, padding: "8px 0" }}>
            <p>You have no saved resumes or CVs yet. Create your first document below.</p>
            <div className={s.row}>
              <Link href="/candidate/resume" className={s.primary}>Create Resume</Link>
              <Link href="/candidate/cv">Create CV</Link>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {docs.map((doc) => {
              const isCv = doc.kind === "cv" || doc.resumeFormat === "academic-cv";
              return (
                <article
                  key={doc.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 12,
                    padding: "12px 14px",
                    borderRadius: 10,
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-app)",
                  }}
                >
                  <div style={{ display: "grid", gap: 3 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong>{doc.title || (isCv ? "Untitled CV" : "Untitled Resume")}</strong>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: "color-mix(in srgb, var(--accent-primary) 14%, var(--bg-surface))",
                          color: "var(--accent-primary)",
                        }}
                      >
                        {isCv ? "CV" : "Resume"}
                      </span>
                    </div>
                    <small style={{ color: "var(--text-secondary)" }}>
                      Last modified: {formatDate(doc.updatedAt)}
                    </small>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={s.line}
                      style={{ padding: "6px 10px", fontSize: 13 }}
                      onClick={() => setPreviewDoc(doc)}
                    >
                      <Eye size={14} /> Preview
                    </button>
                    <Link
                      href={docHref(doc)}
                      className={s.line}
                      style={{ padding: "6px 10px", fontSize: 13 }}
                    >
                      <Pencil size={14} /> Edit
                    </Link>
                    <button type="button" className={s.line} onClick={() => {
                      duplicateResumeVersion(doc.id);
                      refresh();
                    }}>Duplicate</button>
                    <DownloadPdf doc={doc} />
                    {confirmDeleteId === doc.id ? (
                      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <button
                          type="button"
                          className={s.primary}
                          style={{ padding: "6px 10px", fontSize: 12, background: "#dc2626", borderColor: "#dc2626" }}
                          onClick={() => handleDelete(doc.id)}
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          style={{ padding: "6px 8px", fontSize: 12 }}
                          onClick={() => setConfirmDeleteId("")}
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={s.line}
                        style={{ padding: "6px 10px", fontSize: 13 }}
                        onClick={() => setConfirmDeleteId(doc.id)}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section id="application-history" className={s.box} aria-label="Application History">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Application History · {completedCount(apps)} completed</h2>
          <Link href="/candidate/jobs" className={s.line} style={{ padding: "6px 12px", fontSize: 13 }}>
            Find &amp; Tailor Jobs →
          </Link>
        </div>

        {!apps.length ? (
          <p>
            No job applications prepared yet. Open any listing in Find Jobs to check your profile match and generate a tailored Resume or CV.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {apps.map((app) => (
              <article
                key={app.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-app)",
                }}
              >
                <div style={{ display: "grid", gap: 2 }}>
                  <strong>{app.jobTitle || "Job Application"}</strong>
                  <small style={{ color: "var(--text-secondary)" }}>
                    {app.company || "Employer"}{app.location ? ` · ${app.location}` : ""} · Updated {formatDate(app.updatedAt)}
                  </small>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <select
                    aria-label={`Application status for ${app.jobTitle || "job"}`}
                    value={app.status || "Saved"}
                    onChange={(e) => {
                      updateApplicationStatus(app.id, e.target.value);
                      refresh();
                    }}
                    style={{ width: "auto", padding: "6px 10px", fontSize: 13 }}
                  >
                    {APPLICATION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                  {app.resumeId && (
                    <Link
                      href={`/candidate/${app.documentType === "CV" ? "cv" : "resume"}?id=${encodeURIComponent(app.resumeId)}`}
                      className={s.line}
                      style={{ padding: "6px 10px", fontSize: 13 }}
                    >
                      Open Document
                    </Link>
                  )}
                  {app.jobId && !String(app.jobId).startsWith("EXT-") && (
                    <Link
                      href={`/candidate/jobs/${encodeURIComponent(app.jobId)}`}
                      className={s.line}
                      style={{ padding: "6px 10px", fontSize: 13 }}
                    >
                      View Job
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {previewDoc && (
        <dialog
          ref={dialogRef}
          closedby="any"
          onClose={() => setPreviewDoc(null)}
          aria-label="Document preview"
          style={{
            margin: "auto",
            width: "min(840px, 95vw)",
            maxHeight: "92dvh",
            borderRadius: 12,
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            padding: 16,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <strong>{previewDoc.title || "Document Preview"}</strong>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href={docHref(previewDoc)} className={s.primary} style={{ padding: "6px 12px" }}>
                Edit Document
              </Link>
              <button type="button" onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </div>
          <div style={{ overflow: "auto", background: "#fff", borderRadius: 8 }}>
            <DeferredPreview
              template={previewDoc.selectedTemplate || previewDoc.templateId || "enhancv-classic-slate"}
              profile={previewDoc.snapshot ? forPrint(previewDoc.snapshot, previewDoc.selectedTemplate || "") : profile || {}}
              customization={previewDoc.customization || {}}
            />
          </div>
        </dialog>
      )}
    </div>
  );
}
