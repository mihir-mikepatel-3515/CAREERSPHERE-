
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  CheckCircle2,
  LockKeyhole,
  RefreshCw,
  ChevronDown,
} from "lucide-react";

import {
  getProfileData,
  getProfileCompletionDetails,
  canAccessResume,
  canAccessPortfolio,
  getUnlockThresholds,
} from "@/lib/profileManager";

export default function ProfileUnlockStatus() {
  const [details, setDetails] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const refreshProfileStatus = useCallback(() => {
    const profile = getProfileData();
    const completion = getProfileCompletionDetails(profile);

    setDetails(completion);
  }, []);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        refreshProfileStatus();
      }
    });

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
      cancelled = true;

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
          Loading profile strength...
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

  return (
    <section className="cs-panel cs-unlock-panel">
      {/* PROFILE STRENGTH ACCORDION HEADER */}
      <button
        type="button"
        className="cs-unlock-accordion-trigger"
        onClick={() => setIsExpanded((previous) => !previous)}
        aria-expanded={isExpanded}
        aria-controls="cs-profile-strength-content"
      >
        <div className="cs-unlock-accordion-heading">
          <div className="cs-unlock-accordion-icon">
            <CheckCircle2 size={21} />
          </div>

          <div className="cs-unlock-accordion-title">
            <p className="cs-eyebrow">PROFILE STRENGTH</p>

            <h2>Your CareerSphere profile</h2>

            <span>
              Your approved Master Career Profile completion status.
            </span>
          </div>
        </div>

        <div className="cs-unlock-accordion-right">
          <strong>{percentage}%</strong>

          <span>
            {isExpanded ? "Hide details" : "View details"}
          </span>

          <ChevronDown
            size={20}
            className={`cs-unlock-accordion-arrow ${
              isExpanded ? "is-open" : ""
            }`}
          />
        </div>
      </button>

      {/* COLLAPSIBLE PROFILE STRENGTH CONTENT */}
      {isExpanded && (
        <div
          id="cs-profile-strength-content"
          className="cs-unlock-accordion-content"
        >
          <p className="cs-unlock-description">
            Resume and CV Builders unlock at 60%. Portfolio Studio is always available;
            public portfolio publishing requires {portfolioThreshold}% profile completion.
          </p>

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

          {/* FEATURE UNLOCKS */}
          <div className="cs-unlock-milestones">
            {/* AI RESUME BUILDER */}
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

                <span>Included with your account</span>

                <small>
                  Available — create as many resume versions as you need
                </small>
              </div>

              <Link
                href="/candidate/resume"
                className="cs-unlock-action"
              >
                Open Resume
              </Link>
            </div>

            {/* PUBLIC PORTFOLIO PUBLISHING */}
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
                <strong>Public Portfolio Publishing</strong>

                <span>Available with no profile completion threshold</span>

                <small>
                  Available — create and publish your portfolio
                </small>
              </div>

              <Link href="/candidate/portfolio" className="cs-unlock-action">
                Open Portfolio Studio
              </Link>
            </div>
          </div>

          {/* PROFILE UPDATE ACTION */}
          <div className="cs-unlock-next-step">
            <div>
              <strong>Your CareerSphere tools are available</strong>

              <span>
                All features are included. Add profile information when it helps strengthen your applications.
              </span>
            </div>

            <Link href="/candidate/profile">
              Update Profile
            </Link>
          </div>

          <p className="cs-unlock-footnote">
            Only approved Master Career Profile information contributes
            to your completion percentage. Pending AI suggestions are
            not counted until you review and approve them.
          </p>
        </div>
      )}
    </section>
  );
}
