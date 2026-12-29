"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import styles from "./Onboarding.module.css";

const SAMPLE_CAREER_TEXT =
  "My name is Rahul Patel. I completed my B.Tech in Computer Engineering in 2022. I have two years of experience as a Full Stack Developer. I work with React, Next.js, TypeScript, Node.js, and Supabase. I have developed e-commerce websites and management dashboards. I am looking for Full Stack Developer opportunities in Gujarat.";

const TOUR_STEPS = [
  {
    id: "enter",
    selector: '[data-tour="ai-composer"]',
    title: "Enter Your Career Information",
    description:
      "Type or paste your career paragraph, attach a resume, choose an AI Agent, or try sample text below. The AI Composer stays interactive while the tour is open.",
  },
  {
    id: "review",
    selector: '[data-tour="ai-composer"]',
    title: "Review & Approve Extracted Data",
    description:
      "Click Extract Information to review structured fields. Edit any detail, approve individual sections, or click Approve All to save to your Master Profile.",
  },
  {
    id: "profile",
    selector: '[data-tour="master-profile"]',
    title: "Build Your Master Profile",
    description:
      "Your approved details update your Master Profile and completion percentage immediately.",
  },
  {
    id: "improve",
    selector: '[data-tour="career-kit-resume"]',
    title: "Resume Builder & AI Text Improvement",
    description:
      "Once your Master Profile reaches 50% completion, unlock Resume Builder. You can also test live AI text improvement right here.",
  },
  {
    id: "cover",
    selector: '[data-tour="career-kit-cover"]',
    title: "Tailored Cover Letters",
    description:
      "Generate and download tailored cover letters aligned with your Master Profile and target roles.",
  },
  {
    id: "portfolio",
    selector: '[data-tour="career-kit-portfolio"]',
    title: "Online Portfolio Studio",
    description:
      "Showcase your projects, skills, and experience on a live shareable portfolio website or exportable HTML.",
  },
  {
    id: "resume",
    selector: '[data-tour="career-kit-jobs"]',
    title: "Discover Matching Jobs",
    description:
      "Explore personalized Gujarat-first, India, and remote job opportunities matched to your approved Master Profile.",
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

  // Interactive Step 5 AI Text Improvement state
  const [draftText, setDraftText] = useState("I make websites and work with React and fix bugs.");
  const [improvedText, setImprovedText] = useState("");
  const [improving, setImproving] = useState(false);
  const [improveError, setImproveError] = useState("");
  const [acceptedText, setAcceptedText] = useState("");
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

  async function handleTourImprove() {
    const text = draftText.trim();
    if (!text || improving) return;
    setImproving(true);
    setImproveError("");
    try {
      const res = await fetch("/api/resume/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: text,
          action: "Improve Professional Summary",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.suggestion) {
        throw new Error(json.error || "Unable to improve text right now.");
      }
      setImprovedText(json.suggestion);
    } catch (err) {
      setImproveError(err.message || "AI improvement failed. Your original text is preserved.");
    } finally {
      setImproving(false);
    }
  }

  const popTop = rect
    ? rect.top + rect.height + 14 + 260 < window.innerHeight
      ? rect.top + rect.height + 14
      : Math.max(16, rect.top - 260)
    : 100;
  const popLeft = rect
    ? Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - 380))
    : Math.max(12, (window.innerWidth - 360) / 2);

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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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

        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{step.title}</h3>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
          {step.description}
        </p>

        {step.id === "enter" && (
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

        {step.id === "profile" && (
          <div style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, background: "var(--bg-app)" }}>
            Current Master Profile completion: <strong>{progressPercentage}%</strong>
          </div>
        )}

        {step.id === "improve" && (
          <div style={{ display: "grid", gap: 8 }}>
            <textarea
              rows={3}
              className={styles.textarea}
              style={{ fontSize: 12.5, padding: 8 }}
              aria-label="Text to improve with AI"
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                setImproveError("");
              }}
            />
            <button
              type="button"
              className={styles.primaryBtn}
              style={{ height: 32, fontSize: 12.5, justifySelf: "start" }}
              onClick={handleTourImprove}
              disabled={improving || !draftText.trim()}
            >
              {improving ? <LoaderCircle size={13} /> : <Sparkles size={13} />}
              {improving ? " Improving..." : " Improve with AI"}
            </button>

            {improveError && (
              <p role="alert" style={{ margin: 0, fontSize: 12, color: "var(--danger)" }}>
                {improveError}
              </p>
            )}

            {improvedText && (
              <div style={{ display: "grid", gap: 6, padding: 8, borderRadius: 8, background: "var(--bg-app)", border: "1px solid var(--border-subtle)" }}>
                <strong style={{ fontSize: 12 }}>Improved Text:</strong>
                <textarea
                  rows={3}
                  className={styles.textarea}
                  style={{ fontSize: 12.5, padding: 6 }}
                  aria-label="Improved text suggestion"
                  value={improvedText}
                  onChange={(e) => setImprovedText(e.target.value)}
                />
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                    onClick={() => {
                      setDraftText(improvedText);
                      setAcceptedText(improvedText);
                      setImprovedText("");
                    }}
                  >
                    <Check size={12} /> Accept
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                    onClick={handleTourImprove}
                    disabled={improving}
                  >
                    <RefreshCw size={12} /> Regenerate
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ height: 28, padding: "0 10px", fontSize: 12 }}
                    onClick={() => setImprovedText("")}
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}

            {acceptedText && !improvedText && (
              <p role="status" style={{ margin: 0, fontSize: 12, color: "var(--success)" }}>
                Improvement accepted!
              </p>
            )}
          </div>
        )}

        {step.id === "resume" && (
          <div style={{ fontSize: 12.5, padding: "8px 10px", borderRadius: 8, background: "var(--bg-app)" }}>
            {progressPercentage >= 50
              ? `Profile is ${progressPercentage}% complete — Resume Builder is unlocked!`
              : `Profile is ${progressPercentage}% complete — reach 50% to unlock Resume Builder.`}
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
              }}
            >
              I&apos;m Ready!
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
