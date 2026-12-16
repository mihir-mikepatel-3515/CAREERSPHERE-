
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
  LayoutDashboard,
  Target,
  LockKeyhole,
  Mail,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";
import { listResumes } from "@/services/resumeService";
import { listCoverLetters } from "@/services/coverLetterService";
import { AnimatedNumber } from "@/app/components/common/MotionPrimitives";

import {
  getProfileData,
  getProfileCompletionDetails,
  canAccessResume,
  canAccessPortfolio,
  createProfileProposals,
} from "@/lib/profileManager";

import {
  getSavedJobs,
  getApplications,
} from "@/lib/storage";

import ProfileUnlockStatus from "@/app/components/dashboard/ProfileUnlockStatus";
import ProfileInputMethods from "@/app/components/profile/ProfileInputMethods";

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
  const [resumeActionsOpen, setResumeActionsOpen] = useState(true);

  const [dashboard, setDashboard] = useState({
    loaded: false,
    name: "Candidate",
    completion: 0,
    incompleteSections: [],
    savedJobs: [],
    applications: [],
    resumes: [],
    coverLetters: [],
    resumeAccess: false,
    portfolioAccess: false,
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
        Math.max(0, Number(completionDetails?.percentage) || 0)
      );

      setDashboard({
        loaded: true,
        name:
          personal.fullName ||
          member?.name ||
          "Candidate",
        completion,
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
        portfolioAccess: canAccessPortfolio(profile),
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

  const recentApplications = dashboard.applications.slice(0, 5);

  const stats = [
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
  ];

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

          <Link href="/candidate/jobs" className="cs-primary-button">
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
                  <div className="cs-stat-top">
                    <div className={`cs-stat-icon ${item.color}`}>
                      <Icon size={21} />
                    </div>

                    <ArrowUpRight
                      size={18}
                      className="cs-stat-arrow"
                    />
                  </div>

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
                </Link>
              );
            })}
          </section>

          <section className="cs-resume-action-accordion">
            <button
              type="button"
              className="cs-resume-action-accordion-trigger"
              aria-expanded={resumeActionsOpen}
              aria-controls="cs-resume-action-list"
              onClick={() => setResumeActionsOpen((open) => !open)}
            >
              <span>Build your resume</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {resumeActionsOpen && (
              <div id="cs-resume-action-list">
                <ProfileInputMethods
                  variant="dashboard-compact"
                  onAnalyzeText={handleDashboardAnalysis}
                  onAnalyzeDocument={handleDashboardAnalysis}
                  showManualForm={false}
                  onShowManualFormChange={handleManualProfileRedirect}
                />
              </div>
            )}
          </section>

          <ProfileUnlockStatus />

          {/* QUICK ACTIONS */}
          <section className="cs-panel cs-quick-actions">
            <div className="cs-panel-heading">
              <div>
                <h2>Quick actions</h2>
                <p>Continue building your career.</p>
              </div>
              <button
                type="button"
                className="cs-text-link"
                onClick={() => setActiveTab("ai-builder")}
              >
                Open AI Builder <ArrowRight size={16} />
              </button>
            </div>

            <div className="cs-quick-actions-grid">
              <Link href="/candidate/profile" className="cs-action-card">
                <div className="cs-action-icon blue">
                  <CircleUserRound size={18} />
                </div>
                <div>
                  <strong>Master Profile</strong>
                  <span>Add &amp; review info</span>
                </div>
                <ArrowUpRight size={16} />
              </Link>

              <Link
                href={dashboard.resumeAccess ? "/candidate/resume" : "/candidate/profile"}
                className="cs-action-card"
              >
                <div className="cs-action-icon purple">
                  {dashboard.resumeAccess ? <Sparkles size={18} /> : <LockKeyhole size={18} />}
                </div>
                <div>
                  <strong>{dashboard.resumeAccess ? "Build Resume" : "Resume Studio"}</strong>
                  <span>{dashboard.resumeAccess ? "Ready to create" : "Unlocks at 60%"}</span>
                </div>
                <ArrowUpRight size={16} />
              </Link>

              <Link
                href={dashboard.portfolioAccess ? "/candidate/portfolio" : "/candidate/profile"}
                className="cs-action-card"
              >
                <div className="cs-action-icon orange">
                  {dashboard.portfolioAccess ? <Target size={18} /> : <LockKeyhole size={18} />}
                </div>
                <div>
                  <strong>{dashboard.portfolioAccess ? "My Portfolio" : "Portfolio"}</strong>
                  <span>{dashboard.portfolioAccess ? "Showcase projects" : "Unlocks at 80%"}</span>
                </div>
                <ArrowUpRight size={16} />
              </Link>

              <Link href="/candidate/jobs" className="cs-action-card">
                <div className="cs-action-icon green">
                  <BriefcaseBusiness size={18} />
                </div>
                <div>
                  <strong>Find Jobs</strong>
                  <span>Explore listings</span>
                </div>
                <ArrowUpRight size={16} />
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
              Resume Studio unlocks at 60% completion and Portfolio Studio unlocks at 80%.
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
