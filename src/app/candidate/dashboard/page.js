
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowUpRight,
  BriefcaseBusiness,
  FileText,
  Bookmark,
  ClipboardList,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  CircleUserRound,
  Target,
  Clock3,
  LockKeyhole,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";

import {
  getProfileData,
  getProfileCompletionDetails,
  canAccessResume,
  canAccessPortfolio,
} from "@/lib/profileManager";

import {
  getSavedJobs,
  getApplications,
} from "@/lib/storage";

import ProfileUnlockStatus from "@/app/components/dashboard/ProfileUnlockStatus";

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
  const [dashboard, setDashboard] = useState({
    loaded: false,
    name: "Candidate",
    profile: {},
    completion: 0,
    sections: [],
    savedJobs: [],
    applications: [],
    resumeAccess: false,
    portfolioAccess: false,
  });

  // LOAD AND REFRESH DASHBOARD DATA
  const loadDashboard = useCallback(() => {
    try {
      const member = getCurrentMember();
      const profile = getProfileData();

      const savedJobs = getSavedJobs();
      const applications = getApplications();

      const personal = profile.personalInfo || {};

      const completionDetails =
        getProfileCompletionDetails(profile);

      const completion = Math.min(
        100,
        Math.max(
          0,
          Number(completionDetails?.percentage) || 0
        )
      );

      setDashboard({
        loaded: true,

        name:
          personal.fullName ||
          member?.name ||
          "Candidate",

        profile,

        completion,

        sections: completionDetails?.sections || [],

        savedJobs: Array.isArray(savedJobs)
          ? savedJobs
          : [],

        applications: Array.isArray(applications)
          ? applications
          : [],

        resumeAccess: canAccessResume(profile),

        portfolioAccess: canAccessPortfolio(profile),
      });
    } catch (error) {
      console.error(
        "Unable to load dashboard data:",
        error
      );

      setDashboard((current) => ({
        ...current,
        loaded: true,
      }));
    }
  }, []);

  // INITIAL LOAD + AUTOMATIC REFRESH
  useEffect(() => {
    loadDashboard();

    function handleDashboardRefresh() {
      loadDashboard();
    }

    window.addEventListener(
      "careersphere-profile-updated",
      handleDashboardRefresh
    );

    window.addEventListener(
      "storage",
      handleDashboardRefresh
    );

    window.addEventListener(
      "focus",
      handleDashboardRefresh
    );

    return () => {
      window.removeEventListener(
        "careersphere-profile-updated",
        handleDashboardRefresh
      );

      window.removeEventListener(
        "storage",
        handleDashboardRefresh
      );

      window.removeEventListener(
        "focus",
        handleDashboardRefresh
      );
    };
  }, [loadDashboard]);

  const recentApplications =
    dashboard.applications.slice(0, 5);

  // DASHBOARD STATISTICS
  const stats = [
    {
      label: "Profile Overview",
      value: `${dashboard.completion}%`,
      detail: "Approved profile completion",
      icon: CircleUserRound,
      color: "blue",
      href: "/candidate/profile",
    },
    {
      label: "Resume Access",
      value: dashboard.resumeAccess
        ? "Unlocked"
        : "Locked",
      detail: dashboard.resumeAccess
        ? "80% profile completion reached"
        : `${Math.max(
            0,
            80 - dashboard.completion
          )}% more to unlock`,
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
    <div className="cs-page">

      {/* WELCOME */}
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">
            CANDIDATE WORKSPACE
          </p>

          <h1>
            Welcome back, {dashboard.name}! 👋
          </h1>

          <p>
            Here's an overview of your career journey and
            progress.
          </p>
        </div>

        <Link
          href="/candidate/jobs"
          className="cs-primary-button"
        >
          <BriefcaseBusiness size={18} />
          Explore Jobs
        </Link>
      </section>

      {/* LIVE STATISTICS */}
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

              <h2>{item.value}</h2>

              <span>{item.detail}</span>
            </Link>
          );
        })}
      </section>

      {/* PROFILE UNLOCK STATUS */}
      <ProfileUnlockStatus />

      {/* PROFILE PROGRESS + QUICK ACTIONS */}
      <section className="cs-dashboard-grid">

        {/* PROFILE PROGRESS */}
        <div className="cs-panel cs-profile-progress">
          <div className="cs-panel-heading">
            <div>
              <h2>Profile strength</h2>

              <p>
                Your approved master profile completion.
              </p>
            </div>

            <span className="cs-progress-percentage">
              {dashboard.completion}%
            </span>
          </div>

          <div
            className="cs-progress-track"
            role="progressbar"
            aria-valuenow={dashboard.completion}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Profile completion"
          >
            <div
              className="cs-progress-fill"
              style={{
                width: `${dashboard.completion}%`,
              }}
            />
          </div>

          <div className="cs-progress-message">
            <Sparkles size={18} />

            <span>
              {dashboard.completion === 100
                ? "Excellent! Your master profile is complete."
                : dashboard.completion >= 80
                  ? "Your resume studio is unlocked. Complete the remaining details to unlock your portfolio."
                  : "Keep adding approved career information to unlock your resume studio."}
            </span>
          </div>

          {/* CORE PROFILE CHECKLIST */}
          <div className="cs-checklist">
            {dashboard.sections.map((section) => (
              <div
                key={section.id}
                className={
                  section.complete
                    ? "cs-check-complete"
                    : ""
                }
              >
                {section.complete ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <Clock3 size={18} />
                )}

                {section.label}
              </div>
            ))}
          </div>

          <Link
            href="/candidate/profile"
            className="cs-text-link"
          >
            Update your profile
            <ArrowRight size={17} />
          </Link>
        </div>

        {/* QUICK ACTIONS */}
        <div className="cs-panel cs-quick-actions">
          <div className="cs-panel-heading">
            <div>
              <h2>Quick actions</h2>

              <p>
                Continue building your career.
              </p>
            </div>
          </div>

          <Link
            href="/candidate/profile"
            className="cs-action-card"
          >
            <div className="cs-action-icon blue">
              <CircleUserRound size={21} />
            </div>

            <div>
              <strong>Master Profile</strong>

              <span>
                Add and review your career information.
              </span>
            </div>

            <ArrowUpRight size={18} />
          </Link>

          <Link
            href={
              dashboard.resumeAccess
                ? "/candidate/resume"
                : "/candidate/profile"
            }
            className="cs-action-card"
          >
            <div className="cs-action-icon purple">
              {dashboard.resumeAccess ? (
                <Sparkles size={21} />
              ) : (
                <LockKeyhole size={21} />
              )}
            </div>

            <div>
              <strong>
                {dashboard.resumeAccess
                  ? "Build Resume"
                  : "Unlock Resume Studio"}
              </strong>

              <span>
                {dashboard.resumeAccess
                  ? "Create a resume from approved profile data."
                  : "Reach 80% approved profile completion."}
              </span>
            </div>

            <ArrowUpRight size={18} />
          </Link>

          <Link
            href={
              dashboard.portfolioAccess
                ? "/candidate/portfolio"
                : "/candidate/profile"
            }
            className="cs-action-card"
          >
            <div className="cs-action-icon orange">
              {dashboard.portfolioAccess ? (
                <Target size={21} />
              ) : (
                <LockKeyhole size={21} />
              )}
            </div>

            <div>
              <strong>
                {dashboard.portfolioAccess
                  ? "Create Portfolio"
                  : "Unlock Portfolio"}
              </strong>

              <span>
                {dashboard.portfolioAccess
                  ? "Showcase your career and projects."
                  : "Complete 100% of your approved profile."}
              </span>
            </div>

            <ArrowUpRight size={18} />
          </Link>

          <Link
            href="/candidate/jobs"
            className="cs-action-card"
          >
            <div className="cs-action-icon green">
              <BriefcaseBusiness size={21} />
            </div>

            <div>
              <strong>Find Opportunities</strong>

              <span>
                Explore available sample job listings.
              </span>
            </div>

            <ArrowUpRight size={18} />
          </Link>
        </div>
      </section>

      {/* RECENT APPLICATIONS */}
      <section className="cs-panel cs-applications-panel">
        <div className="cs-panel-heading cs-applications-heading">
          <div>
            <h2>Recent applications</h2>

            <p>
              Your latest application tracking records.
            </p>
          </div>

          <Link
            href="/candidate/applications"
            className="cs-text-link"
          >
            View all
            <ArrowRight size={17} />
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
                  {recentApplications.map(
                    (application, index) => (
                      <tr
                        key={
                          application.id ||
                          application._id ||
                          index
                        }
                      >
                        <td>
                          <strong>
                            {application.jobTitle ||
                              "Position unavailable"}
                          </strong>

                          <span>
                            {application.company ||
                              "Company unavailable"}
                          </span>
                        </td>

                        <td>
                          {application.location ||
                            "Not specified"}
                        </td>

                        <td>
                          {formatDate(application.appliedAt)}
                        </td>

                        <td>
                          <span
                            className={`cs-status ${getStatusClass(
                              application.status
                            )}`}
                          >
                            {application.status || "Applied"}
                          </span>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <p className="cs-demo-note">
              Application records are stored locally in this
              browser. They do not confirm employer receipt.
            </p>
          </>
        ) : (
          <div className="cs-dashboard-empty">
            <div>
              <ClipboardList size={25} />
            </div>

            <h3>No applications yet</h3>

            <p>
              Your application records will appear here after
              you create one from a job listing.
            </p>

            <Link
              href="/candidate/jobs"
              className="cs-text-link"
            >
              Explore jobs
              <ArrowRight size={17} />
            </Link>
          </div>
        )}
      </section>

      {/* SAVED JOBS SUMMARY */}
      <section className="cs-panel cs-saved-summary">
        <div className="cs-panel-heading">
          <div>
            <h2>Saved opportunities</h2>

            <p>
              {dashboard.savedJobs.length} jobs saved for later.
            </p>
          </div>

          <Link
            href="/candidate/saved-jobs"
            className="cs-text-link"
          >
            View saved jobs
            <ArrowRight size={17} />
          </Link>
        </div>

        {dashboard.savedJobs.length > 0 ? (
          <div className="cs-saved-job-list">
            {dashboard.savedJobs
              .slice(0, 3)
              .map((job, index) => (
                <Link
                  href={`/candidate/jobs/${job.id}`}
                  className="cs-saved-job-item"
                  key={job.id || index}
                >
                  <div className="cs-saved-job-icon">
                    <BriefcaseBusiness size={19} />
                  </div>

                  <div>
                    <strong>
                      {job.title || "Job title unavailable"}
                    </strong>

                    <span>
                      {job.company || "Company unavailable"}
                      {" · "}
                      {job.location || "Location unavailable"}
                    </span>
                  </div>

                  <ArrowUpRight size={17} />
                </Link>
              ))}
          </div>
        ) : (
          <div className="cs-dashboard-empty compact">
            <p>
              Save jobs that interest you and they will appear here.
            </p>

            <Link
              href="/candidate/jobs"
              className="cs-text-link"
            >
              Find jobs
              <ArrowRight size={17} />
            </Link>
          </div>
        )}
      </section>

      {/* CAREER PROMOTION */}
      <section className="cs-dashboard-bottom">
        <div className="cs-promo-card">
          <div className="cs-promo-icon">
            <Sparkles size={25} />
          </div>

          <div>
            <span>CAREERSPHERE AI</span>

            <h2>
              Your next opportunity starts with a great resume.
            </h2>

            <p>
              Organize your career details and review every
              suggested change before updating your resume.
            </p>

            <Link
              href={
                dashboard.resumeAccess
                  ? "/candidate/resume"
                  : "/candidate/profile"
              }
            >
              {dashboard.resumeAccess
                ? "Open Resume Studio"
                : "Complete your profile"}

              <ArrowRight size={17} />
            </Link>
          </div>
        </div>

        <Link
          href="/candidate/jobs"
          className="cs-find-jobs-card"
        >
          <div>
            <span>READY FOR YOUR NEXT MOVE?</span>

            <h2>Find your next opportunity.</h2>

            <p>
              Explore sample roles across India and worldwide.
            </p>
          </div>

          <div className="cs-find-jobs-arrow">
            <BriefcaseBusiness size={22} />
          </div>
        </Link>
      </section>
    </div>
  );
}
