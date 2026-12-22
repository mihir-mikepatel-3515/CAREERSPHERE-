
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChevronDown,
  FileText,
  Mail,
  Sparkles,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";

import {
  getProfileData,
  getProfileCompletionDetails,
  calculateProfileCompletion,
  canAccessResume,
  createProfileProposals,
} from "@/lib/profileManager";

import {
  getSavedJobs,
  getApplications,
} from "@/lib/storage";

import ProfileCompletionGate from "@/app/components/jobs/ProfileCompletionGate";

const ProfileInputMethods = dynamic(
  () => import("@/app/components/profile/ProfileInputMethods"),
  { loading: () => <div className="cs-dashboard-builder-loading" role="status">Loading profile tools…</div> }
);

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusClass(status) {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "accepted") return "shortlisted";
  if (normalized === "interview") return "review";
  if (normalized === "under review") return "review";
  if (normalized === "rejected") return "rejected";

  return "applied";
}

export default function CandidateDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [resumeActionsOpen, setResumeActionsOpen] = useState(false);

  const [dashboard, setDashboard] = useState({
    loaded: false,
    name: "Candidate",
    completion: 0,
    completionDetails: null,
    incompleteSections: [],
    savedJobs: [],
    applications: [],
    resumes: [],
    coverLetters: [],
    resumeAccess: false,
  });

  const loadDashboard = useCallback(() => {
    try {
      const member = getCurrentMember();
      const profile = getProfileData();

      const savedJobs = getSavedJobs();
      const applications = getApplications();
      const resumes = listResumes();
      const coverLetters = listCoverLetters();

      const personal = profile?.personalInfo || {};

      const completionDetails =
        getProfileCompletionDetails(profile);

      const completion = Math.min(
        100,
        Math.max(0, Number(calculateProfileCompletion(profile)) || 0)
      );

      setDashboard({
        loaded: true,
        name:
          personal.fullName ||
          member?.name ||
          "Candidate",
        completion,
        completionDetails,
        incompleteSections: Array.isArray(completionDetails?.incompleteSections)
          ? completionDetails.incompleteSections
          : [],
        savedJobs: Array.isArray(savedJobs) ? savedJobs : [],
        applications: Array.isArray(applications)
          ? applications
          : [],
        resumes: Array.isArray(resumes) ? resumes : [],
        coverLetters: Array.isArray(coverLetters) ? coverLetters : [],
        resumeAccess: canAccessResume(profile),
      });
    } catch (error) {
      console.error("Unable to load dashboard data:", error);

      setDashboard((current) => ({
        ...current,
        loaded: true,
      }));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        loadDashboard();
      }
    });

    function handleDashboardRefresh() {
      loadDashboard();
    }

    window.addEventListener(
      "careersphere-profile-updated",
      handleDashboardRefresh
    );

    window.addEventListener("storage", handleDashboardRefresh);
    window.addEventListener("focus", handleDashboardRefresh);

    return () => {
      cancelled = true;

      window.removeEventListener(
        "careersphere-profile-updated",
        handleDashboardRefresh
      );

      window.removeEventListener("storage", handleDashboardRefresh);
      window.removeEventListener("focus", handleDashboardRefresh);
    };
  }, [loadDashboard]);

  // AI TEXT AND DOCUMENT EXTRACTION
  // Both use the existing proposal-review workflow.
  async function handleDashboardAnalysis(proposals, source) {
    if (!Array.isArray(proposals) || proposals.length === 0) {
      throw new Error("No profile suggestions were received.");
    }

    const proposalSource =
      source === "DOCUMENT_UPLOAD"
        ? "DOCUMENT_UPLOAD"
        : "AI_TEXT";

    const result = createProfileProposals(
      proposals,
      proposalSource
    );

    if (result === false || result?.success === false) {
      throw new Error(
        result?.message ||
        "Unable to prepare profile suggestions for review."
      );
    }

    // Redirect only after proposals have been created.
    router.push("/candidate/profile");

    return result;
  }

  // MANUAL PROFILE ENTRY
  function handleManualProfileRedirect(isOpen) {
    if (isOpen) {
      router.push("/candidate/profile?mode=manual");
    }
  }

  const recentApplications = useMemo(() => dashboard.applications.slice(0, 4), [dashboard.applications]);
  const recentDocuments = useMemo(() => {
    const resumeItems = dashboard.resumes.map((item) => ({
      id: `resume-${item.id}`,
      title: item.title || "Untitled Resume",
      meta: `Resume · ${item.selectedTemplate || "classic"} · ${formatDate(item.updatedAt)}`,
      href: "/candidate/resume",
      kind: "resume",
    }));
    const letterItems = dashboard.coverLetters.map((item) => ({
      id: `letter-${item.id}`,
      title: item.title || "Untitled Cover Letter",
      meta: `Cover Letter · ${item.companyName || "General"} · ${formatDate(item.updatedAt)}`,
      href: "/candidate/cover-letters",
      kind: "letter",
    }));
    return [...resumeItems, ...letterItems].slice(0, 4);
  }, [dashboard.coverLetters, dashboard.resumes]);

  if (!dashboard.loaded) {
    return (
      <div className="cs-page">
        <div className="cs-panel">
          Loading your CareerSphere dashboard...
        </div>
      </div>
    );
  }

  const remainingCount = dashboard.incompleteSections.length;
  const primaryHref = dashboard.resumeAccess ? "/candidate/resume" : "/candidate/profile";
  const primaryLabel = dashboard.resumeAccess ? "New Tailored Resume" : "Complete Master Profile";

  return (
    <div className="cs-page cs-dashboard-single-screen">
      <ProfileCompletionGate />

      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">WORKSPACE</p>
          <h1>Welcome back, {dashboard.name}</h1>
          <p>
            One Master Profile powering your resumes, cover letters, portfolio, and applications.
          </p>
        </div>

        <div className="cs-dashboard-top-actions">
          <Link href={primaryHref} className="cs-primary-button cs-dashboard-explore">
            <FileText size={17} />
            {primaryLabel}
          </Link>
        </div>
      </section>

      {/* FOCAL POINT 1: PROFILE READINESS */}
      <section className="cs-panel">
        <div className="cs-panel-heading">
          <div>
            <h2>Master Profile · {dashboard.completion}% Ready</h2>
            <p>
              {dashboard.resumeAccess
                ? "Resume Studio is unlocked. Keep your profile updated for stronger AI tailoring."
                : `Reach 50% completion to unlock Resume Studio (${Math.max(0, 50 - dashboard.completion)}% remaining).`}
            </p>
          </div>
          <Link href="/candidate/profile" className="cs-text-link">
            {remainingCount > 0 ? `Review ${remainingCount} remaining sections` : "Manage Master Profile"}
            <ArrowRight size={16} />
          </Link>
        </div>

        <div
          className="cs-quick-access-progress"
          role="progressbar"
          aria-valuenow={dashboard.completion}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Master Profile ${dashboard.completion}% complete`}
          style={{ marginTop: "0.5rem" }}
        >
          <span className="cs-quick-access-progress-track" style={{ flex: 1 }}>
            <span style={{ width: `${dashboard.completion}%` }} />
          </span>
        </div>

        <div style={{ marginTop: "0.9rem", borderTop: "1px solid var(--border-subtle)", paddingTop: "0.8rem" }}>
          <button
            type="button"
            className="cs-dashboard-builder-toggle"
            aria-expanded={resumeActionsOpen}
            aria-controls="cs-resume-action-list"
            onClick={() => setResumeActionsOpen((open) => !open)}
          >
            <Sparkles size={15} aria-hidden="true" />
            {resumeActionsOpen ? "Hide quick AI / CV import" : "Quick import via AI text or CV upload"}
            <ChevronDown size={15} aria-hidden="true" />
          </button>

          <div
            id="cs-resume-action-list"
            className={`cs-resume-action-content ${resumeActionsOpen ? "is-expanded" : ""}`}
            aria-hidden={!resumeActionsOpen}
            inert={!resumeActionsOpen}
          >
            <div className="cs-resume-action-content-inner" style={{ paddingTop: "0.75rem" }}>
              {resumeActionsOpen && (
                <ProfileInputMethods
                  variant="dashboard-compact"
                  onAnalyzeText={handleDashboardAnalysis}
                  onAnalyzeDocument={handleDashboardAnalysis}
                  showManualForm={false}
                  onShowManualFormChange={handleManualProfileRedirect}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FOCAL POINT 2: 2-COLUMN DOCUMENTS & APPLICATIONS */}
      <section className="cs-panel cs-dashboard-assets">
        <div className="cs-dashboard-assets-grid">
          <div className="cs-asset-column">
            <div className="cs-panel-heading">
              <div>
                <h2>Recent Documents</h2>
                <p>Resumes and cover letters synced with your profile.</p>
              </div>
              <Link href="/candidate/resume" className="cs-text-link">
                Open Studio <ArrowRight size={16} />
              </Link>
            </div>

            {recentDocuments.length > 0 ? (
              <div className="cs-saved-job-list">
                {recentDocuments.map((item) => (
                  <Link href={item.href} className="cs-saved-job-item" key={item.id}>
                    <div className="cs-saved-job-icon">
                      {item.kind === "letter" ? <Mail size={17} /> : <FileText size={17} />}
                    </div>
                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.meta}</span>
                    </div>
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="cs-dashboard-empty compact">
                <p>No resumes or cover letters saved yet.</p>
                <Link href={primaryHref} className="cs-text-link">
                  {dashboard.resumeAccess ? "Create your first resume" : "Complete profile to unlock"} <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>

          <div className="cs-asset-column">
            <div className="cs-panel-heading">
              <div>
                <h2>Active Applications</h2>
                <p>
                  {dashboard.applications.length} tracked · {dashboard.savedJobs.length} saved
                </p>
              </div>
              <Link href="/candidate/applications" className="cs-text-link">
                View Tracker <ArrowRight size={16} />
              </Link>
            </div>

            {recentApplications.length > 0 ? (
              <div className="cs-saved-job-list">
                {recentApplications.map((application, index) => (
                  <Link
                    href="/candidate/applications"
                    className="cs-saved-job-item"
                    key={application.id || application._id || index}
                  >
                    <div className="cs-saved-job-icon">
                      <BriefcaseBusiness size={17} />
                    </div>
                    <div>
                      <strong>{application.jobTitle || "Position unavailable"}</strong>
                      <span>
                        {application.company || "Company unavailable"} · {formatDate(application.appliedAt)}
                      </span>
                    </div>
                    <span className={`cs-status ${getStatusClass(application.status)}`}>
                      {application.status || "Applied"}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="cs-dashboard-empty compact">
                <p>No applications tracked yet.</p>
                <Link href="/candidate/jobs" className="cs-text-link">
                  Find jobs <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
