
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  CheckCircle2,
  Circle,
  FileText,
  LockKeyhole,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import {
  getProfileData,
  getProfileCompletionDetails,
  canAccessResume,
  canAccessPortfolio,
} from "@/lib/profileManager";

export default function ProfileUnlockStatus() {
  const [details, setDetails] = useState(null);

  const refreshProfileStatus = useCallback(() => {
    const profile = getProfileData();

    const completion = getProfileCompletionDetails(profile);

    setDetails(completion);
  }, []);

  useEffect(() => {
    refreshProfileStatus();

    function handleProfileUpdate() {
      refreshProfileStatus();
    }

    window.addEventListener(
      "careersphere-profile-updated",
      handleProfileUpdate
    );

    window.addEventListener("storage", handleProfileUpdate);
    window.addEventListener("focus", handleProfileUpdate);

    return () => {
      window.removeEventListener(
        "careersphere-profile-updated",
        handleProfileUpdate
      );

      window.removeEventListener("storage", handleProfileUpdate);
      window.removeEventListener("focus", handleProfileUpdate);
    };
  }, [refreshProfileStatus]);

  if (!details) {
    return (
      <section className="cs-panel cs-unlock-panel">
        <div className="cs-unlock-loading">
          <RefreshCw size={18} />
          Loading your profile progress...
        </div>
      </section>
    );
  }

  const percentage = Math.min(
    100,
    Math.max(0, Number(details.percentage) || 0)
  );

  const resumeUnlocked = canAccessResume();
  const portfolioUnlocked = canAccessPortfolio();

  const incompleteSections = details.incompleteSections || [];
  const completedSections = details.completedSections || [];
  const sections = details.sections || [];

  const nextSection = incompleteSections[0];

  return (
    <section className="cs-panel cs-unlock-panel">
      {/* HEADER */}
      <div className="cs-unlock-heading">
        <div>
          <p className="cs-eyebrow">YOUR PROFILE PROGRESS</p>

          <h2>Build your CareerSphere profile</h2>

          <p>
            Only approved profile information contributes to your
            completion. Pending AI suggestions are not counted.
          </p>
        </div>

        <div className="cs-unlock-percentage">
          <strong>{percentage}%</strong>
          <span>Completed</span>
        </div>
      </div>

      {/* PROGRESS BAR */}
      <div
        className="cs-unlock-progress-track"
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Profile completion"
      >
        <div
          className="cs-unlock-progress-fill"
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* UNLOCK MILESTONES */}
      <div className="cs-unlock-milestones">
        {/* RESUME */}
        <div
          className={`cs-unlock-milestone ${
            resumeUnlocked ? "is-unlocked" : ""
          }`}
        >
          <div className="cs-unlock-milestone-icon">
            {resumeUnlocked ? (
              <CheckCircle2 size={20} />
            ) : (
              <LockKeyhole size={20} />
            )}
          </div>

          <div className="cs-unlock-milestone-content">
            <strong>AI Resume Builder</strong>

            <span>Unlock at 80% profile completion</span>

            <small>
              {resumeUnlocked
                ? "Available — you can build your resume"
                : `${Math.max(0, 80 - percentage)}% more completion required`}
            </small>
          </div>

          <Link
            href={
              resumeUnlocked
                ? "/candidate/resume"
                : "/candidate/profile"
            }
            className="cs-unlock-action"
          >
            {resumeUnlocked ? "Open Resume" : "Complete Profile"}
          </Link>
        </div>

        {/* PORTFOLIO */}
        <div
          className={`cs-unlock-milestone ${
            portfolioUnlocked ? "is-unlocked" : ""
          }`}
        >
          <div className="cs-unlock-milestone-icon">
            {portfolioUnlocked ? (
              <CheckCircle2 size={20} />
            ) : (
              <LockKeyhole size={20} />
            )}
          </div>

          <div className="cs-unlock-milestone-content">
            <strong>Online Portfolio</strong>

            <span>Unlock at 100% profile completion</span>

            <small>
              {portfolioUnlocked
                ? "Available — you can create your portfolio"
                : `${Math.max(0, 100 - percentage)}% more completion required`}
            </small>
          </div>

          <Link
            href={
              portfolioUnlocked
                ? "/candidate/portfolio"
                : "/candidate/profile"
            }
            className="cs-unlock-action"
          >
            {portfolioUnlocked ? "Open Portfolio" : "Complete Profile"}
          </Link>
        </div>
      </div>

      {/* CORE SECTION CHECKLIST */}
      <div className="cs-unlock-sections">
        <div className="cs-unlock-sections-heading">
          <div>
            <h3>Profile completion checklist</h3>

            <p>
              {completedSections.length} of {sections.length} core
              sections completed
            </p>
          </div>

          <Link href="/candidate/profile">
            View all 25 sections
          </Link>
        </div>

        <div className="cs-unlock-checklist">
          {sections.map((section) => (
            <div
              className="cs-unlock-check-item"
              key={section.id}
            >
              {section.complete ? (
                <CheckCircle2
                  size={17}
                  className="is-complete"
                />
              ) : (
                <Circle
                  size={17}
                  className="is-incomplete"
                />
              )}

              <span>{section.label}</span>

              <small>
                {section.complete
                  ? "Completed"
                  : "Not completed"}
              </small>
            </div>
          ))}
        </div>

        {/* NEXT STEP */}
        {nextSection && (
          <div className="cs-unlock-next-step">
            <Sparkles size={18} />

            <div>
              <strong>Next step</strong>

              <span>
                Complete {nextSection.label} to improve your
                profile progress.
              </span>
            </div>

            <Link href="/candidate/profile">
              Continue
            </Link>
          </div>
        )}

        {/* SUCCESS */}
        {!nextSection && (
          <div className="cs-unlock-success">
            <CheckCircle2 size={18} />

            All core profile sections are complete.
          </div>
        )}
      </div>

      {/* EXPLANATION */}
      <p className="cs-unlock-footnote">
        Profile completion is calculated using the required core
        sections. The remaining optional profile sections help
        strengthen your resume and portfolio.
      </p>
    </section>
  );
}
