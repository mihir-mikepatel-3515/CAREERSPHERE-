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
  CircleUserRound,
  Target,
  LockKeyhole,
  Upload,
  ClipboardPenLine,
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
    completion: 0,
    savedJobs: [],
    applications: [],
    resumeAccess: false,
    portfolioAccess: false,
  });

  const loadDashboard = useCallback(() => {
    try {
      const member = getCurrentMember();
      const profile = getProfileData();

      const savedJobs = getSavedJobs();
      const applications = getApplications();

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
        savedJobs: Array.isArray(savedJobs) ? savedJobs : [],
        applications: Array.isArray(applications)
          ? applications
          : [],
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
    loadDashboard();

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
      window.removeEventListener(
        "careersphere-profile-updated",
        handleDashboardRefresh
      );

      window.removeEventListener("storage", handleDashboardRefresh);
      window.removeEventListener("focus", handleDashboardRefresh);
    };
  }, [loadDashboard]);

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
    <div className="cs-page">
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">CANDIDATE WORKSPACE</p>

          <h1>Welcome back, {dashboard.name}! 👋</h1>

          <p>
            Here's an overview of your career journey and progress.
          </p>
        </div>

        <Link href="/candidate/jobs" className="cs-primary-button">
          <BriefcaseBusiness size={18} />
          Explore Jobs
        </Link>
      </section>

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

      <ProfileUnlockStatus />

      {/* AI RESUME BUILDER */}
      <section className="cs-panel cs-dashboard-ai-builder">
        <div className="cs-panel-heading">
          <div>
            <p className="cs-eyebrow">CAREERSPHERE AI</p>
            <h2>AI Resume Builder</h2>

            <p>
              Start with your existing CV or enter your career
              information manually. Review extracted information
              before approving it to your Master Career Profile.
            </p>
          </div>

          <div className="cs-ai-builder-icon">
            <Sparkles size={25} />
          </div>
        </div>

        <div className="cs-ai-builder-options">
          <Link
            href="/candidate/profile?mode=upload"
            className="cs-ai-builder-option"
          >
            <div className="cs-ai-option-icon">
              <Upload size={22} />
            </div>

            <div>
              <strong>Upload CV for Extract Data</strong>

              <span>
                Upload your existing resume and extract your
                professional information for review.
              </span>
            </div>

            <ArrowUpRight size={19} />
          </Link>

          <Link
            href="/candidate/profile?mode=manual"
            className="cs-ai-builder-option"
          >
            <div className="cs-ai-option-icon">
              <ClipboardPenLine size={22} />
            </div>

            <div>
              <strong>Fill It Manually</strong>

              <span>
                Enter your personal details, education, work
                experience, skills and projects.
              </span>
            </div>

            <ArrowUpRight size={19} />
          </Link>
        </div>

        <div className="cs-ai-builder-note">
          <LockKeyhole size={16} />

          <span>
            Your resume builder unlocks at 60% approved profile
            completion. Extracted or manually entered suggestions
            must be reviewed before approval.
          </span>
        </div>

        {dashboard.resumeAccess && (
          <Link
            href="/candidate/resume"
            className="cs-primary-button cs-ai-open-resume"
          >
            <FileText size={18} />
            Open Resume Builder
            <ArrowRight size={17} />
          </Link>
        )}
      </section>

      {/* QUICK ACTIONS */}
      <section className="cs-panel cs-quick-actions">
        <div className="cs-panel-heading">
          <div>
            <h2>Quick actions</h2>

            <p>Continue building your career.</p>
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
            <strong>Master Career Profile</strong>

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
                : "Reach 60% approved profile completion."}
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
                : "Reach 80% approved profile completion."}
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
              Explore available job listings.
            </span>
          </div>

          <ArrowUpRight size={18} />
        </Link>
      </section>

      {/* RECENT APPLICATIONS */}
      <section className="cs-panel cs-applications-panel">
        <div className="cs-panel-heading cs-applications-heading">
          <div>
            <h2>Recent applications</h2>

            <p>Your latest application tracking records.</p>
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
                  {recentApplications.map((application, index) => (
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
                        {application.location || "Not specified"}
                      </td>

                      <td>{formatDate(application.appliedAt)}</td>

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
                  ))}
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

      {/* SAVED JOBS */}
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
              Explore available roles across India and worldwide.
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