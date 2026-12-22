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
  Download,
  Trash2,
} from "lucide-react";
import Navbar from "../components/layout/Navbar";
import DeferredPreview from "../components/resume/DeferredPreview";
import { deleteResumeVersion, listResumes } from "@/services/resumeService";
import { getApplications, updateApplicationStatus } from "@/lib/storage";
import { getProfileData } from "@/lib/profileManager";
import { getCurrentMember } from "@/lib/memberAuth";
import DashboardChat from "./DashboardChat";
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

export function Workspace({ children }) {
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
          {children}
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
      setApps(getApplications().slice(0, 10));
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

      <DashboardChat onProfileUpdated={refresh} />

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
                    <Link
                      href={docHref(doc, "&print=1")}
                      className={s.line}
                      style={{ padding: "6px 10px", fontSize: 13 }}
                    >
                      <Download size={14} /> Download PDF
                    </Link>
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
          <h2 style={{ margin: 0, fontSize: 18 }}>Application History</h2>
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
              template={previewDoc.templateId || "enhancv-classic-slate"}
              profile={profile || {}}
              customization={previewDoc.customization || {}}
            />
          </div>
        </dialog>
      )}
    </div>
  );
}
