
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

import {
  ArrowUpRight,
  BriefcaseBusiness,
  FileText,
  Bookmark,
  ClipboardList,
  Sparkles,
  ArrowRight,
  ChevronDown,
  CircleUserRound,
  Globe,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  Settings,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import { AnimatedNumber } from "@/app/components/common/MotionPrimitives";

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

import ProfileUnlockStatus from "@/app/components/dashboard/ProfileUnlockStatus";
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

  const recentApplications = useMemo(() => dashboard.applications.slice(0, 5), [dashboard.applications]);

  const stats = useMemo(() => [
    {
      label: "Profile Completion",
      value: `${dashboard.completion}%`,
      detail: "Approved profile completion",
      icon: CircleUserRound,
      color: "blue",
      href: "/candidate/profile",
    },
    {
      label: "Resume Access",
      value: dashboard.resumeAccess ? "Unlocked" : "Locked",
      detail: dashboard.resumeAccess
        ? "60% profile completion reached"
        : `${Math.max(0, 60 - dashboard.completion)}% more to unlock`,
      icon: FileText,
      color: "purple",
      href: dashboard.resumeAccess
        ? "/candidate/resume"
        : "/candidate/profile",
    },
    {
      label: "Saved Jobs",
      value: String(dashboard.savedJobs.length),
      detail: "Jobs saved in this browser",
      icon: Bookmark,
      color: "orange",
      href: "/candidate/saved-jobs",
    },
    {
      label: "Applications",
      value: String(dashboard.applications.length),
      detail: "Your application records",
      icon: ClipboardList,
      color: "green",
      href: "/candidate/applications",
    },
  ], [dashboard.applications.length, dashboard.completion, dashboard.resumeAccess, dashboard.savedJobs.length]);

  if (!dashboard.loaded) {
    return (
      <div className="cs-page">
        <div className="cs-panel">
          Loading your CareerSphere dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="cs-page cs-dashboard-single-screen">
      <ProfileCompletionGate />
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">CANDIDATE WORKSPACE</p>

          <h1>Welcome back, {dashboard.name}! 👋</h1>

          <p>
            One Master Profile powering your resumes, cover letters, portfolios, and applications.
          </p>
        </div>

        <div className="cs-dashboard-top-actions">
          <div className="cs-dashboard-tabs" role="tablist" aria-label="Dashboard sections">
            {[
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "ai-builder", label: "AI Profile Builder", icon: Sparkles },
              { id: "assets", label: "Saved Assets", count: dashboard.resumes.length + dashboard.coverLetters.length, icon: FileText },
              { id: "applications", label: "Jobs & Tracker", count: dashboard.applications.length, icon: ClipboardList },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-label={tab.count === undefined ? tab.label : `${tab.label} (${tab.count})`}
                className={`cs-dashboard-tab ${activeTab === tab.id ? "is-active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <tab.icon size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count !== undefined && <small>{tab.count}</small>}
              </button>
            ))}
          </div>

          <Link href="/candidate/jobs" className="cs-primary-button cs-dashboard-explore">
            <BriefcaseBusiness size={18} />
            Explore Jobs
          </Link>
        </div>
      </section>

      {activeTab === "overview" && (
        <>
          {/* DASHBOARD STATISTICS */}
          <section className="cs-stats-grid">
            {stats.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  href={item.href}
                  className="cs-stat-card"
                  key={item.label}
                >
                  <div className={`cs-stat-icon ${item.color}`}>
                    <Icon size={20} />
                  </div>
                  <div className="cs-stat-copy">
                    <p>{item.label}</p>
                    <h2>
                      {typeof item.value === "number" ? (
                        <AnimatedNumber value={item.value} />
                      ) : /^\d+%$/.test(String(item.value)) ? (
                        <AnimatedNumber value={parseInt(item.value, 10)} suffix="%" />
                      ) : (
                        item.value
                      )}
                    </h2>
                    <span>{item.detail}</span>
                  </div>
                  <ArrowUpRight size={18} className="cs-stat-arrow" />
                </Link>
              );
            })}
          </section>

          <section className="cs-resume-action-accordion cs-dashboard-builder">
            <div className="cs-dashboard-builder-heading">
              <div>
                <h2>Build your resume</h2>
                <p>Start with AI, upload an existing CV, or add details manually.</p>
              </div>
              <button
                type="button"
                className="cs-dashboard-builder-toggle"
                aria-expanded={resumeActionsOpen}
                aria-controls="cs-resume-action-list"
                onClick={() => setResumeActionsOpen((open) => !open)}
              >
                {resumeActionsOpen ? "Hide options" : "Show options"}
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </div>
            <div
              id="cs-resume-action-list"
              className={`cs-resume-action-content ${resumeActionsOpen ? "is-expanded" : ""}`}
              aria-hidden={!resumeActionsOpen}
              inert={!resumeActionsOpen}
            >
              <div className="cs-resume-action-content-inner">
                {(resumeActionsOpen || activeTab === "ai-builder") && <ProfileInputMethods
                  variant="dashboard-compact"
                  onAnalyzeText={handleDashboardAnalysis}
                  onAnalyzeDocument={handleDashboardAnalysis}
                  showManualForm={false}
                  onShowManualFormChange={handleManualProfileRedirect}
                />}
              </div>
            </div>
          </section>

          <ProfileUnlockStatus completionDetails={dashboard.completionDetails} resumeAccess={dashboard.resumeAccess} />

          {/* QUICK ACCESS */}
          <section className="cs-panel cs-quick-access">
            <div className="cs-panel-heading">
              <div>
                <h2>Quick Access</h2>
                <p>Continue building your professional profile and career.</p>
              </div>
            </div>

            <div className="cs-quick-access-grid">
              <Link
                href="/candidate/dashboard"
                className="cs-quick-access-card"
                onClick={(event) => {
                  event.preventDefault();
                  document.querySelector(".cs-dashboard-content")?.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <div className="cs-quick-access-icon is-blue">
                  <LayoutDashboard size={20} aria-hidden="true" />
                </div>
                <div className="cs-quick-access-copy">
                  <h3>Workspace</h3>
                  <p>Your candidate dashboard and career activity.</p>
                </div>
                <ArrowUpRight className="cs-quick-access-arrow" size={18} aria-hidden="true" />
              </Link>

              {[
                {
                  title: "Resume Builder",
                  description: "Create a polished, tailored resume.",
                  href: "/candidate/resume",
                  key: "resume",
                  icon: FileText,
                },
                {
                  title: "CV Builder",
                  description: "Build and customize your CV layout.",
                  href: "/candidate/cv",
                  key: "cv",
                  icon: FileText,
                },
              ].map((item) => {
                const Icon = item.icon;
                const unlocked = dashboard.resumeAccess;
                const href = unlocked ? item.href : "/candidate/profile";

                return (
                  <Link
                    href={href}
                    className={`cs-quick-access-card ${unlocked ? "" : "is-locked"}`}
                    key={item.key}
                    aria-label={`${item.title}${unlocked ? "" : `, locked. Complete ${dashboard.completion}% of 60% required to unlock.`}`}
                  >
                    <div className="cs-quick-access-icon is-purple">
                      {unlocked ? (
                        <Icon size={20} aria-hidden="true" />
                      ) : (
                        <LockKeyhole size={19} aria-hidden="true" />
                      )}
                    </div>
                    <div className="cs-quick-access-copy">
                      <h3>{item.title}</h3>
                      <p>{unlocked ? item.description : `Complete ${dashboard.completion}% of 60% required to unlock.`}</p>
                      {!unlocked && (
                        <div
                          className="cs-quick-access-progress"
                          role="progressbar"
                          aria-valuenow={dashboard.completion}
                          aria-valuemin={0}
                          aria-valuemax={60}
                          aria-label={`${dashboard.completion}% of 60% profile completion required`}
                        >
                          <span>{dashboard.completion}% / 60%</span>
                          <span className="cs-quick-access-progress-track">
                            <span
                              style={{
                                width: `${Math.min(100, (dashboard.completion / 60) * 100)}%`,
                              }}
                            />
                          </span>
                        </div>
                      )}
                    </div>
                    {!unlocked && (
                      <span className="cs-quick-access-lock-badge">
                        <LockKeyhole size={13} aria-hidden="true" />
                        Locked
                      </span>
                    )}
                    <ArrowUpRight className="cs-quick-access-arrow" size={18} aria-hidden="true" />
                  </Link>
                );
              })}

              <Link href="/candidate/portfolio" className="cs-quick-access-card">
                <div className="cs-quick-access-icon is-green">
                  <Globe size={20} aria-hidden="true" />
                </div>
                <div className="cs-quick-access-copy">
                  <h3>Online Portfolio</h3>
                  <p>Design your portfolio and showcase your work.</p>
                </div>
                <ArrowUpRight className="cs-quick-access-arrow" size={18} aria-hidden="true" />
              </Link>

              <Link href="/candidate/profile" className="cs-quick-access-card">
                <div className="cs-quick-access-icon is-blue">
                  <CircleUserRound size={20} aria-hidden="true" />
                </div>
                <div className="cs-quick-access-copy">
                  <h3>My Profile</h3>
                  <p>Review and strengthen your Master Profile.</p>
                  <div
                    className="cs-quick-access-profile-progress"
                    role="progressbar"
                    aria-valuenow={dashboard.completion}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Profile ${dashboard.completion}% complete`}
                  >
                    <span>{dashboard.completion}% complete</span>
                    <span className="cs-quick-access-progress-track">
                      <span style={{ width: `${dashboard.completion}%` }} />
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="cs-quick-access-arrow" size={18} aria-hidden="true" />
              </Link>

              <Link href="/candidate/settings" className="cs-quick-access-card">
                <div className="cs-quick-access-icon is-slate">
                  <Settings size={20} aria-hidden="true" />
                </div>
                <div className="cs-quick-access-copy">
                  <h3>Account Settings</h3>
                  <p>Manage your account preferences and security.</p>
                </div>
                <ArrowUpRight className="cs-quick-access-arrow" size={18} aria-hidden="true" />
              </Link>
            </div>
          </section>

          {dashboard.incompleteSections.length > 0 && (
            <section className="cs-panel">
              <div className="cs-panel-heading">
                <div>
                  <h2>Recommended Next Steps</h2>
                  <p>Complete these Master Profile sections to strengthen resumes and unlock all studios.</p>
                </div>
                <Link href="/candidate/profile?mode=manual" className="cs-text-link">
                  Update Profile <ArrowRight size={16} />
                </Link>
              </div>
              <div className="resume-skill-chips">
                {dashboard.incompleteSections.slice(0, 5).map((section) => (
                  <Link
                    key={section.id || section.label}
                    href="/candidate/profile?mode=manual"
                    className="cs-chip-link"
                  >
                    {section.label || section}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {activeTab === "ai-builder" && (
        <section className="cs-panel cs-dashboard-ai-builder">
          <div className="cs-panel-heading">
            <div>
              <p className="cs-eyebrow">PROFILE INPUT ACTIONS</p>
              <h2>Add via AI Text, Upload CV, or Fill Manually</h2>
              <p>
                Extracted suggestions go through Profile Review before saving to your Master Profile.
              </p>
            </div>
            <div className="cs-ai-builder-icon">
              <Sparkles size={25} />
            </div>
          </div>

          <ProfileInputMethods
            variant="dashboard-compact"
            onAnalyzeText={handleDashboardAnalysis}
            onAnalyzeDocument={handleDashboardAnalysis}
            showManualForm={false}
            onShowManualFormChange={handleManualProfileRedirect}
          />

          <div className="cs-ai-builder-note">
            <LockKeyhole size={16} />
            <span>
              Resume and CV Builders unlock at 60% completion. Portfolio Studio is always available; public publishing requires 80%.
            </span>
          </div>
        </section>
      )}

      {activeTab === "assets" && (
        <section className="cs-panel cs-dashboard-assets">
          <div className="cs-dashboard-assets-grid">
            <div className="cs-asset-column">
              <div className="cs-panel-heading">
                <div>
                  <h2>Recent Resumes</h2>
                  <p>Your saved resume versions.</p>
                </div>
                <Link href="/candidate/resume" className="cs-text-link">
                  Open Studio <ArrowRight size={16} />
                </Link>
              </div>

              {dashboard.resumes.length > 0 ? (
                <div className="cs-saved-job-list">
                  {dashboard.resumes.slice(0, 4).map((item) => (
                    <Link href="/candidate/resume" className="cs-saved-job-item" key={item.id}>
                      <div className="cs-saved-job-icon">
                        <FileText size={18} />
                      </div>
                      <div>
                        <strong>{item.title || "Untitled Resume"}</strong>
                        <span>
                          Template: {item.selectedTemplate || "classic"} · Updated {formatDate(item.updatedAt)}
                        </span>
                      </div>
                      <ArrowUpRight size={17} />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="cs-dashboard-empty compact">
                  <p>No resume versions saved yet.</p>
                  <Link href="/candidate/resume" className="cs-text-link">
                    Create your first resume <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </div>

            <div className="cs-asset-column">
              <div className="cs-panel-heading">
                <div>
                  <h2>Recent Cover Letters</h2>
                  <p>Job-tailored letters linked to your profile.</p>
                </div>
                <Link href="/candidate/cover-letters" className="cs-text-link">
                  Open Studio <ArrowRight size={16} />
                </Link>
              </div>

              {dashboard.coverLetters.length > 0 ? (
                <div className="cs-saved-job-list">
                  {dashboard.coverLetters.slice(0, 4).map((item) => (
                    <Link href="/candidate/cover-letters" className="cs-saved-job-item" key={item.id}>
                      <div className="cs-saved-job-icon">
                        <Mail size={18} />
                      </div>
                      <div>
                        <strong>{item.title || "Untitled Cover Letter"}</strong>
                        <span>
                          {item.companyName || "General"} · Updated {formatDate(item.updatedAt)}
                        </span>
                      </div>
                      <ArrowUpRight size={17} />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="cs-dashboard-empty compact">
                  <p>No cover letters created yet.</p>
                  <Link href="/candidate/cover-letters" className="cs-text-link">
                    Draft a cover letter <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === "applications" && (
        <>
          <section className="cs-panel cs-applications-panel">
            <div className="cs-panel-heading cs-applications-heading">
              <div>
                <h2>Recent applications</h2>
                <p>Your latest application tracking records.</p>
              </div>
              <Link href="/candidate/applications" className="cs-text-link">
                View all <ArrowRight size={17} />
              </Link>
            </div>

            {recentApplications.length > 0 ? (
              <>
                <div className="cs-table-wrapper">
                  <table className="cs-table">
                    <thead>
                      <tr>
                        <th>POSITION</th>
                        <th>LOCATION</th>
                        <th>DATE</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentApplications.map((application, index) => (
                        <tr key={application.id || application._id || index}>
                          <td>
                            <strong>{application.jobTitle || "Position unavailable"}</strong>
                            <span>{application.company || "Company unavailable"}</span>
                          </td>
                          <td>{application.location || "Not specified"}</td>
                          <td>{formatDate(application.appliedAt)}</td>
                          <td>
                            <span className={`cs-status ${getStatusClass(application.status)}`}>
                              {application.status || "Applied"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="cs-demo-note">
                  Application records are stored locally in this browser.
                </p>
              </>
            ) : (
              <div className="cs-dashboard-empty compact">
                <p>No applications yet. Create one from a job listing.</p>
                <Link href="/candidate/jobs" className="cs-text-link">
                  Explore jobs <ArrowRight size={17} />
                </Link>
              </div>
            )}
          </section>

          <section className="cs-panel cs-saved-summary">
            <div className="cs-panel-heading">
              <div>
                <h2>Saved opportunities</h2>
                <p>
                  {dashboard.savedJobs.length} {dashboard.savedJobs.length === 1 ? "job" : "jobs"} saved.
                </p>
              </div>
              <Link href="/candidate/saved-jobs" className="cs-text-link">
                View saved jobs <ArrowRight size={17} />
              </Link>
            </div>

            {dashboard.savedJobs.length > 0 ? (
              <div className="cs-saved-job-list">
                {dashboard.savedJobs.slice(0, 3).map((job, index) => (
                  <Link
                    href={`/candidate/jobs/${job.id}`}
                    className="cs-saved-job-item"
                    key={job.id || index}
                  >
                    <div className="cs-saved-job-icon">
                      <BriefcaseBusiness size={19} />
                    </div>
                    <div>
                      <strong>{job.title || "Job title unavailable"}</strong>
                      <span>
                        {job.company || "Company unavailable"} · {job.location || "Location unavailable"}
                      </span>
                    </div>
                    <ArrowUpRight size={17} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="cs-dashboard-empty compact">
                <p>Save jobs that interest you and they will appear here.</p>
                <Link href="/candidate/jobs" className="cs-text-link">
                  Find jobs <ArrowRight size={17} />
                </Link>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
