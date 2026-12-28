"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  LayoutDashboard,
  FileText,
  BriefcaseBusiness,
  Mail,
  Globe,
  Settings,
  Eye,
  Pencil,
  Trash2,
  PlusCircle,
} from "lucide-react";
import { completedCount } from "@/lib/jobs/completion.mjs";
import { Journey, Empty } from "./Guidance";
import { listCoverLetters } from "@/services/coverLetterService";
import { getPortfolioCollection } from "@/services/portfolioService";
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
  ["resume", "Resume / CV Builder", FileText],
  ["cover-letters", "Cover Letters", Mail],
  ["portfolio", "Online Portfolio", Globe],
  ["documents","Saved Documents",FileText],
  ["jobs", "Jobs", BriefcaseBusiness],
  ["settings", "Settings", Settings],
];

const ROUTE_LABELS = {
  dashboard: "Dashboard",
  profile: "Master Profile",
  resume: "Resume / CV Builder",
  cv: "Resume / CV Builder",
  "cover-letters": "Cover Letters",
  portfolio: "Online Portfolio",
  jobs: "Find My Job",
  applications: "Applications",
  documents: "Saved Documents",
  "saved-jobs": "Saved Jobs",
  "saved-searches": "Saved Searches",
  settings: "Settings",
  ats: "ATS Resume Checker",
  interview: "Interview Prep",
  "career-development": "Career Development",
  notifications: "Notifications",
  "ai-chat": "AI Assistant",
  preferences: "Job Preferences",
  apply: "Apply",
};

const NAV_HISTORY_KEY = "careersphere_nav_history_v1";

function buildBreadcrumbSegments(pathname, searchParams) {
  const parts = String(pathname || "/candidate/dashboard")
    .split("/")
    .filter(Boolean);
  const sub = parts.slice(1); // strip "candidate"
  if (!sub.length || sub[0] === "dashboard") {
    return [{ label: "Dashboard", href: "/candidate/dashboard", current: true }];
  }

  const segments = [{ label: "Dashboard", href: "/candidate/dashboard", current: false }];
  const section = sub[0];

  if (section === "resume" || section === "cv") {
    const hasId = Boolean(searchParams?.get("id"));
    const hasTemplate = Boolean(searchParams?.get("template"));
    segments.push({
      label: "Resume / CV Builder",
      href: "/candidate/resume",
      current: !hasId && !hasTemplate,
    });
    if (hasId) {
      segments.push({ label: "Edit", href: null, current: true });
    } else if (hasTemplate) {
      segments.push({ label: "Templates", href: null, current: true });
    }
    return segments;
  }

  if (section === "cover-letters") {
    const hasId = Boolean(searchParams?.get("id"));
    segments.push({
      label: "Cover Letters",
      href: "/candidate/cover-letters",
      current: !hasId,
    });
    if (hasId) segments.push({ label: "Edit", href: null, current: true });
    return segments;
  }

  if (section === "jobs") {
    segments.push({ label: "Find My Job", href: "/candidate/jobs", current: sub.length === 1 });
    if (sub[1] === "preferences") {
      segments.push({ label: "Preferences", href: null, current: true });
    } else if (sub.length >= 2) {
      segments.push({
        label: "Job Details",
        href: `/candidate/jobs/${encodeURIComponent(sub[1])}`,
        current: sub.length === 2,
      });
      if (sub[2] === "apply") {
        segments.push({ label: "Apply", href: null, current: true });
      }
    }
    return segments;
  }

  if (section === "applications") {
    segments.push({ label: "Applications", href: "/candidate/applications", current: sub.length === 1 });
    if (sub.length >= 2) {
      segments.push({ label: "Details", href: null, current: true });
    }
    return segments;
  }

  segments.push({
    label: ROUTE_LABELS[section] || section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    href: `/candidate/${section}`,
    current: true,
  });
  return segments;
}

function CandidateBreadcrumbInner() {
  const pathname = usePathname() || "/candidate/dashboard";
  const searchParams = useSearchParams();
  const router = useRouter();
  const isDashboard = pathname === "/candidate/dashboard";
  const [hasInAppBack, setHasInAppBack] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(NAV_HISTORY_KEY);
      const history = raw ? JSON.parse(raw) : [];
      const currentFull = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
      if (Array.isArray(history)) {
        if (history[history.length - 1] !== currentFull) {
          const next = [...history, currentFull].slice(-20);
          window.sessionStorage.setItem(NAV_HISTORY_KEY, JSON.stringify(next));
          queueMicrotask(() => setHasInAppBack(next.length > 1));
        } else {
          queueMicrotask(() => setHasInAppBack(history.length > 1));
        }
      }
    } catch {
      queueMicrotask(() => setHasInAppBack(false));
    }
  }, [pathname, searchParams]);

  function handleBack() {
    if (hasInAppBack) {
      try {
        const raw = window.sessionStorage.getItem(NAV_HISTORY_KEY);
        const history = raw ? JSON.parse(raw) : [];
        if (Array.isArray(history) && history.length > 1) {
          history.pop();
          window.sessionStorage.setItem(NAV_HISTORY_KEY, JSON.stringify(history));
          router.back();
          return;
        }
      } catch {
        // Fall through to safe dashboard fallback
      }
    }
    router.push("/candidate/dashboard");
  }

  const segments = buildBreadcrumbSegments(pathname, searchParams);

  return (
    <div className={s.breadcrumbBar}>
      {!isDashboard && (
        <button
          type="button"
          className={s.backBtn}
          aria-label="Go back"
          title="Go back"
          onClick={handleBack}
        >
          <ArrowLeft size={16} />
        </button>
      )}
      <nav aria-label="Breadcrumb" className={s.breadcrumbNav}>
        <ol className={s.breadcrumbList}>
          {segments.map((seg, idx) => (
            <li key={`${seg.label}-${idx}`} className={s.breadcrumbItem}>
              {idx > 0 && <ChevronRight size={14} className={s.breadcrumbSep} aria-hidden="true" />}
              {seg.current || !seg.href ? (
                <span className={s.breadcrumbActive} aria-current="page">
                  {seg.label}
                </span>
              ) : (
                <Link href={seg.href} className={s.breadcrumbLink}>
                  {seg.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

function CandidateBreadcrumb() {
  return (
    <Suspense fallback={<div className={s.breadcrumbBar} style={{ minHeight: 36 }} />}>
      <CandidateBreadcrumbInner />
    </Suspense>
  );
}

function formatDate(value) {
  if (!value) return "Recently saved";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Recently saved";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function BuilderGate({ section, children }) {
  const [details, setDetails] = useState(null);
  useEffect(() => {
    function refresh() {
      try {
        setDetails(getProfileCompletionDetails());
      } catch {
        setDetails({ percentage: 0, incompleteSections: [] });
      }
    }
    refresh();
    window.addEventListener("careersphere-profile-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("careersphere-user-data-ready", refresh);
    return () => {
      window.removeEventListener("careersphere-profile-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("careersphere-user-data-ready", refresh);
    };
  }, []);
  const thresholds = getUnlockThresholds();
  const minimum = section === "portfolio" ? thresholds.portfolio : thresholds.resume;
  const locked = details && details.percentage < minimum;
  if (!details) return <p role="status">Checking profile completion…</p>;
  if (!locked) return children;
  const pct = Math.min(100, Math.max(0, Number(details.percentage) || 0));
  return (
    <section className={s.gateCard} aria-labelledby="completion-title">
      <h2 id="completion-title">Please complete at least {minimum}% of your profile to continue.</h2>
      <p style={{ color: "var(--text-secondary)", margin: 0 }}>
        Your profile is currently {pct}% complete. Add a few more details to reach the {minimum}% target.
      </p>
      <div className={s.gateProgress}>
        <div className={s.gateProgressHead}>
          <span className={s.gateBadge}>{pct}% complete</span>
          <small style={{ color: "var(--text-secondary)" }}>Target: {minimum}%</small>
        </div>
        <div className={s.gateBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={s.gateFill} style={{ width: `${pct}%` }} />
        </div>
      </div>
      {details.incompleteSections.length > 0 && (
        <ul className={s.gateList}>
          {details.incompleteSections.slice(0, 5).map(({ label }) => (
            <li key={label}>
              <PlusCircle size={15} aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className={s.gateActions}>
        <Link className={s.gatePrimary} href="/candidate/profile">Complete Profile</Link>
        <Link className={s.gateSecondary} href="/candidate/dashboard">Dashboard</Link>
      </div>
    </section>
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
  const current = path.split("/")[2];
  const mappedCurrent = current === "cv" ? "resume" : current;
  const group = current==="profile"?"dashboard":["saved-jobs", "applications"].includes(mappedCurrent) ? "jobs" : mappedCurrent;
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
            value={group}
            onChange={(event) => router.push("/candidate/" + event.target.value)}
          >
            {!navigation.some(([id]) => id === group) && (
              <option value={group}>Current page</option>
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
              aria-current={group === id ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <main className={s.scroll} key={path}>
          <CandidateBreadcrumb />
          {group === "jobs" && (
            <nav aria-label="Jobs" className={s.jobTabs}>
              {[
                ["jobs", "Job Finder"],
                ["saved-jobs", "Saved Jobs"],
                ["applications", "Applications"],
              ].map(([section, label]) => (
                <Link key={section} href={"/candidate/" + section}
                  aria-current={current === section ? "page" : undefined}>
                  {label}
                </Link>
              ))}
            </nav>
          )}
          <ReviewContext.Provider value={[...review, ...conversation]}>
            {path === "/candidate/profile" ? (
              <ProfileReview pending={proposals.length > 0}>{children}</ProfileReview>
            ) : ["resume", "cover-letters", "portfolio"].includes(path.split("/")[2]) ? (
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
  const [materials, setMaterials] = useState({});
  const [apps, setApps] = useState([]);
  const [displayName, setDisplayName] = useState("");
  const [profile, setProfile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const dialogRef = useRef(null);

  const refresh = useCallback(() => {
    try {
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
        setMaterials({
          coverLetters: listCoverLetters(),
          portfolios: getPortfolioCollection().portfolios || [],
        });
      } else {
        setDocs([]);
        setApps([]);
      }
    } catch {
      setDocs([]);
      setApps([]);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("careersphere-user-data-ready", refresh);
    window.addEventListener("careersphere-profile-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("careersphere-user-data-ready", refresh);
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

  const progress = profile && getProfileCompletionDetails(profile);
  return (
    <div className={s.wrap}>
      <div>
        <h1>Welcome back{displayName ? `, ${displayName}` : ""}</h1>
      </div>
      {progress && docs && (
        <Journey
          progress={progress}
          profile={profile}
          docs={docs}
          coverLetters={materials.coverLetters || []}
          portfolios={materials.portfolios || []}
        />
      )}
      <DashboardChat onProfileUpdated={refresh} returning={Boolean(progress?.percentage || profile?.updatedAt)} />

      <section id="my-documents" className={s.box} aria-label="My Documents">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>My Documents</h2>
          {docs?.length > 0 && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/candidate/resume" className={s.line} style={{ padding: "6px 12px", fontSize: 13 }}>
              + New Resume
            </Link>
            <Link href="/candidate/resume?kind=cv" className={s.line} style={{ padding: "6px 12px", fontSize: 13 }}>
              + New CV
            </Link>
          </div>}
        </div>

        {!docs ? (
          <p>Loading documents…</p>
        ) : !docs.length ? (
          <Empty icon={FileText} href={progress?.resumeUnlocked ? "/candidate/resume" : "/candidate/profile"}
            action={progress?.resumeUnlocked ? "Create a resume" : "Build Master Profile"}>
            {progress?.resumeUnlocked ? "Turn your approved profile into a document you can edit and download." : "Reach 50% profile completion to start a resume or CV."}
          </Empty>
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
          {apps.length > 0 && <Link href="/candidate/applications" className={s.line}>View applications →</Link>}
        </div>

        {!apps.length ? (
          <Empty icon={BriefcaseBusiness} href="/candidate/jobs" action="Find jobs">Choose a role to prepare your application and track it here.</Empty>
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
