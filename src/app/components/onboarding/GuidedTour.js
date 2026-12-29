"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./Onboarding.module.css";

const SAMPLE_CAREER_TEXT =
  "My name is Rahul Patel. I completed my B.Tech in Computer Engineering in 2022. I have two years of experience as a Full Stack Developer. I work with React, Next.js, TypeScript, Node.js, and Supabase. I have developed e-commerce websites and management dashboards. I am looking for Full Stack Developer opportunities in Gujarat.";

const TOUR_STEPS = [
  {
    id: "profile",
    selector: '[data-tour="master-profile"]',
    title: "Master Profile",
    description:
      "Complete core details (Personal Information, Professional Headline, Professional Summary, Work Experience, Education) to hit 50%.",
  },
  {
    id: "ai-entry",
    selector: '[data-tour="ai-composer"]',
    title: "AI Quick Entry / Upload Resume",
    description:
      "Paste your background or upload an existing resume to reach 50% quickly. Review and approve extracted data before saving.",
  },
  {
    id: "resume",
    selector: '[data-tour="career-kit-resume"]',
    title: "Resume Builder",
    gateBadge: true,
    description:
      "Build ATS-friendly and modern resumes synced directly from your Master Profile, with PDF and Word (.docx) exports.",
  },
  {
    id: "cover",
    selector: '[data-tour="career-kit-cover"]',
    title: "Cover Letters",
    gateBadge: true,
    description:
      "Generate tailored cover letters aligned with your Master Profile and target roles.",
  },
  {
    id: "portfolio",
    selector: '[data-tour="career-kit-portfolio"]',
    title: "Online Portfolio",
    gateBadge: true,
    description:
      "Publish a shareable live portfolio website or export a self-contained offline HTML portfolio.",
  },
  {
    id: "jobs",
    selector: '[data-tour="career-kit-jobs"]',
    title: "Jobs",
    description:
      "Discover roles matched to your Master Profile with match scores and staleness indicators once ready.",
  },
];

export default function GuidedTour({
  open,
  progressPercentage = 0,
  onClose,
  onComplete,
  onSkip,
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);
  const [blockedByModal, setBlockedByModal] = useState(false);

  const measure = useCallback(() => {
    if (!open) return;
    const modalOpen = Boolean(
      document.querySelector('[role="dialog"][aria-modal="true"]')
    );
    setBlockedByModal(modalOpen);
    if (modalOpen) {
      setRect(null);
      return;
    }
    const step = TOUR_STEPS[stepIdx];
    const el = step ? document.querySelector(step.selector) : null;
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    setRect({
      top: Math.max(8, r.top - 4),
      left: Math.max(8, r.left - 4),
      width: Math.min(window.innerWidth - 16, r.width + 8),
      height: Math.min(window.innerHeight - 16, r.height + 8),
    });
  }, [open, stepIdx]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(()=>{
      document.querySelector(TOUR_STEPS[stepIdx].selector)?.scrollIntoView({block:"nearest",inline:"nearest"});
      measure();
    },40);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const observer = new MutationObserver(() => {
      const modalOpen = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      setBlockedByModal((prev) => {
        if (prev !== modalOpen) {
          if (!modalOpen) setTimeout(measure, 40);
          return modalOpen;
        }
        return prev;
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const onKey = (e) => {
      if (e.key === "Escape" && !document.querySelector('[role="dialog"][aria-modal="true"]')) {
        onSkip?.();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, measure, onClose, onSkip,stepIdx]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  function fillSampleInComposer() {
    const textarea = document.querySelector('#ai-composer-section textarea[aria-label="Career information"]');
    if (!textarea) return;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
    setter?.call(textarea, [textarea.value.trimEnd(),SAMPLE_CAREER_TEXT].filter(Boolean).join("\n"));
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.focus();
  }

  const popTop = rect
    ? rect.top + rect.height + 14 + 280 < window.innerHeight
      ? rect.top + rect.height + 14
      : Math.max(16, Math.min(window.innerHeight - 300, rect.top - 260))
    : 100;
  const popLeft = rect
    ? Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - 382))
    : Math.max(12, (window.innerWidth - 360) / 2);
  const roundedPct = Math.round(Number(progressPercentage) || 0);
  const remainingPct = Math.max(0, 50 - roundedPct);
  const isUnlocked = roundedPct >= 50;

  return (
    <>
      {rect && !blockedByModal ? (
        <div
          className={styles.spotlightRing}
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
          aria-hidden="true"
        />
      ) : null}
      <aside
        className={styles.tourPopover}
        role="dialog"
        aria-modal="false"
        aria-label={step.title}
        style={{
          top: popTop,
          left: popLeft,
          width: "min(370px, calc(100vw - 24px))",
          display: blockedByModal ? "none" : undefined,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span className={styles.stepPill}>{stepIdx + 1} / {TOUR_STEPS.length}</span>
          <button
            type="button"
            className={styles.skipBtn}
            onClick={() => {
              onSkip?.();
              onClose?.();
            }}
          >
            Skip Tour
          </button>
        </div>

        {!isUnlocked && (
          <div
            style={{
              display: "grid",
              gap: 3,
              padding: "7px 10px",
              borderRadius: 10,
              background: "var(--bg-app)",
              border: "1px solid var(--border-subtle)",
              fontSize: 12,
            }}
          >
            <strong style={{ color: "var(--accent-primary)" }}>
              Profile: {roundedPct}% / 50% required
            </strong>
            <span style={{ color: "var(--text-secondary)", fontSize: 11.5 }}>
              Add {remainingPct}% more to unlock Resume Builder, Cover Letters &amp; Online Portfolio.
            </span>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{step.title}</h3>
          {step.gateBadge && (
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: isUnlocked ? "rgba(21, 128, 61, 0.12)" : "rgba(180, 83, 9, 0.12)",
                color: isUnlocked ? "var(--success, #15803d)" : "var(--warning, #b45309)",
              }}
            >
              {isUnlocked ? "Unlocked" : "Locked until 50%"}
            </span>
          )}
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
          {step.description}
        </p>

        {step.id === "ai-entry" && (
          <div style={{ display: "grid", gap: 6 }}>
            <button
              type="button"
              className={styles.secondaryBtn}
              style={{ height: 32, fontSize: 12.5, justifySelf: "start" }}
              onClick={fillSampleInComposer}
            >
              Use Sample Career Text
            </button>
            <small style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              Sample data is not saved until you extract and approve it.
            </small>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 4 }}>
          {stepIdx > 0 ? (
            <button type="button" className={styles.secondaryBtn} style={{ height: 34 }} onClick={() => setStepIdx((i) => i - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}
          {isLast ? (
            <button
              type="button"
              className={styles.primaryBtn}
              style={{ height: 34 }}
              onClick={() => {
                onComplete?.();
                onClose?.();
                const targetEl =
                  document.querySelector('[data-tour="master-profile"]') ||
                  document.querySelector('#ai-composer-section textarea[aria-label="Career information"]');
                targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
                if (targetEl && typeof targetEl.focus === "function") targetEl.focus();
              }}
            >
              Start Completing Profile
            </button>
          ) : (
            <button type="button" className={styles.primaryBtn} style={{ height: 34 }} onClick={() => setStepIdx((i) => i + 1)}>
              Next →
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
