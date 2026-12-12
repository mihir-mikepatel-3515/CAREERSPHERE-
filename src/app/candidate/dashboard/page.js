"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  CircleUserRound,
  Target,
  LockKeyhole,
  Upload,
  ClipboardPenLine,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { getCurrentMember } from "@/lib/memberAuth";

import {
  getProfileData,
  getProfileCompletionDetails,
  canAccessResume,
  canAccessPortfolio,
  createProfileProposals,
} from "@/lib/profileManager";

import { extractProfileFromDocument } from "@/lib/profileExtraction";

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
  const router = useRouter();
  const cvInputRef = useRef(null);

  const [cvUploading, setCvUploading] = useState(false);
  const [cvStatus, setCvStatus] = useState("");
  const [cvError, setCvError] = useState("");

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

  async function handleDashboardCvUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setCvError("");
    setCvStatus("");

    const extension = file.name
      .slice(file.name.lastIndexOf("."))
      .toLowerCase();

    if (![".pdf", ".docx"].includes(extension)) {
      setCvError("Please select a PDF or DOCX document.");
      event.target.value = "";
      return;
    }

    if (file.size <= 0) {
      setCvError("The selected document is empty.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setCvError("File size must be 10 MB or smaller.");
      event.target.value = "";
      return;
    }

    try {
      setCvUploading(true);
      setCvStatus(`Extracting information from ${file.name}...`);

      const proposals = await extractProfileFromDocument(file);

      if (!Array.isArray(proposals) || proposals.length === 0) {
        setCvError("No profile information was found in this document.");
        setCvStatus("");
        return;
      }

      const result = createProfileProposals(proposals, "DOCUMENT_UPLOAD");

      if (result?.success === false) {
        setCvError(result.message || "Unable to prepare profile suggestions.");
        setCvStatus("");
        return;
      }

      setCvStatus(`${proposals.length} suggestions extracted. Opening review...`);
      router.push("/candidate/profile");
    } catch (error) {
      setCvError(error.message || "Unable to extract document information.");
      setCvStatus("");
    } finally {
      setCvUploading(false);
      if (cvInputRef.current) {
        cvInputRef.current.value = "";
      }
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
    <div className="cs-page">
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">CANDIDATE WORKSPACE</p>

          <h1>Welcome back, {dashboard.name}! 👋</h1>

          <p>
            Here&apos;s an overview of your career journey and progress.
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

        <input
          ref={cvInputRef}
          type="file"
          accept=".pdf,.docx"
          onChange={handleDashboardCvUpload}
          hidden
          disabled={cvUploading}
        />

        <div className="cs-ai-builder-options">
          <button
            type="button"
            className="cs-ai-builder-option"
            onClick={() => cvInputRef.current?.click()}
            disabled={cvUploading}
          >
            <div className="cs-ai-option-icon">
              {cvUploading ? (
                <LoaderCircle size={22} className="cs-spin" />
              ) : (
                <Upload size={22} />
              )}
            </div>

            <div>
              <strong>
                {cvUploading
                  ? "Extracting CV Data..."
                  : "Upload CV for Extract Data"}
              </strong>

              <span>
                Select a PDF or DOCX resume directly from your device to
                extract career details for review.
              </span>
            </div>

            <ArrowUpRight size={19} />
          </button>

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

        {cvStatus && (
          <div className="cs-ai-builder-status" role="status">
            <LoaderCircle size={16} className="cs-spin" />
            <span>{cvStatus}</span>
          </div>
        )}

        {cvError && (
          <div className="cs-ai-builder-error" role="alert">
            <AlertCircle size={16} />
            <span>{cvError}</span>
          </div>
        )}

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

        <div className="cs-quick-actions-grid">
          <Link
            href="/candidate/profile"
            className="cs-action-card"
          >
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
            href={
              dashboard.resumeAccess
                ? "/candidate/resume"
                : "/candidate/profile"
            }
            className="cs-action-card"
          >
            <div className="cs-action-icon purple">
              {dashboard.resumeAccess ? (
                <Sparkles size={18} />
              ) : (
                <LockKeyhole size={18} />
              )}
            </div>

            <div>
              <strong>
                {dashboard.resumeAccess
                  ? "Build Resume"
                  : "Resume Studio"}
              </strong>

              <span>
                {dashboard.resumeAccess
                  ? "Ready to create"
                  : "Unlocks at 60%"}
              </span>
            </div>

            <ArrowUpRight size={16} />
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
                <Target size={18} />
              ) : (
                <LockKeyhole size={18} />
              )}
            </div>

            <div>
              <strong>
                {dashboard.portfolioAccess
                  ? "My Portfolio"
                  : "Portfolio"}
              </strong>

              <span>
                {dashboard.portfolioAccess
                  ? "Showcase projects"
                  : "Unlocks at 80%"}
              </span>
            </div>

            <ArrowUpRight size={16} />
          </Link>

          <Link
            href="/candidate/jobs"
            className="cs-action-card"
          >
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
              {dashboard.savedJobs.length}{" "}
              {dashboard.savedJobs.length === 1 ? "job" : "jobs"} saved for later.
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