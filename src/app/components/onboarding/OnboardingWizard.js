"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useState } from "react";
import { Check, FileText, LoaderCircle, RefreshCw, Sparkles, Upload } from "lucide-react";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { persistOnboardingState } from "@/lib/onboardingState";
import { useToast } from "@/context/ToastContext";
import styles from "./Onboarding.module.css";

const RECOMMENDED_TEMPLATES = RESUME_TEMPLATES.filter((t) => t.kind !== "cv").slice(0, 6);

export default function OnboardingWizard({
  memberId,
  initialState,
  onComplete,
  onSkip,
  onUploadFile,
  onExtractText,
}) {
  const toast = useToast();
  const [step, setStep] = useState(initialState?.onboarding_current_step || 1);
  const [startMode, setStartMode] = useState("fresh");
  const [targetRole, setTargetRole] = useState(initialState?.target_job_role || "");
  const [goal, setGoal] = useState(initialState?.resume_goal || "ats");
  const [selectedTemplate, setSelectedTemplate] = useState(
    initialState?.preferred_template_id || RECOMMENDED_TEMPLATES[0]?.id || ""
  );
  const [introText, setIntroText] = useState("");
  const [improvedText, setImprovedText] = useState("");
  const [improveError, setImproveError] = useState("");
  const [improving, setImproving] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        handleSkipAll();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveStep(patch) {
    return persistOnboardingState(patch, memberId);
  }

  async function handleSkipAll() {
    const next = await saveStep({
      onboarding_skipped: true,
      onboarding_current_step: step,
      target_job_role: targetRole.trim(),
      resume_goal: goal,
      preferred_template_id: selectedTemplate,
    });
    onSkip?.(next);
  }

  async function handleResumeUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      toast?.error?.("Please upload a PDF or DOCX file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast?.error?.("File must be 10 MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      await saveStep({
        onboarding_completed: true,
        onboarding_current_step: step,
        resume_goal: goal,
        preferred_template_id: selectedTemplate,
      });
      if (onUploadFile) {
        await onUploadFile(file);
      }
      onComplete?.();
    } finally {
      setBusy(false);
    }
  }

  async function handleImproveIntro() {
    const text = introText.trim();
    if (!text || improving) return;
    setImproving(true);
    setImproveError("");
    try {
      const res = await fetch("/api/resume/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: text,
          targetRole: targetRole.trim(),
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

  async function handleNext() {
    const nextStep = Math.min(4, step + 1);
    setStep(nextStep);
    await saveStep({
      onboarding_current_step: nextStep,
      target_job_role: targetRole.trim(),
      resume_goal: goal,
      preferred_template_id: selectedTemplate,
    });
  }

  async function handleFinish({ extractIntoProfile = false } = {}) {
    setBusy(true);
    try {
      const next = await saveStep({
        onboarding_completed: true,
        onboarding_current_step: 4,
        target_job_role: targetRole.trim(),
        resume_goal: goal,
        preferred_template_id: selectedTemplate,
      });
      if (extractIntoProfile && introText.trim() && onExtractText) {
        await onExtractText(introText.trim());
      }
      onComplete?.(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label="Welcome to CareerSphere">
      <div className={styles.dialog}>
        <div className={styles.topRow}>
          <span className={styles.stepPill}>Step {step} of 4</span>
          <button type="button" className={styles.skipBtn} onClick={handleSkipAll}>
            Skip Setup
          </button>
        </div>

        {step === 1 && (
          <>
            <div className={styles.titleBlock}>
              <h2>Do you already have a resume?</h2>
              <p>Start by importing an existing resume or tell us the role you are targeting.</p>
            </div>

            <div className={styles.choiceGrid}>
              <label
                className={`${styles.choiceCard} ${startMode === "upload" ? styles.choiceCardActive : ""}`}
                onClick={() => setStartMode("upload")}
              >
                <strong><Upload size={16} /> Upload Existing Resume</strong>
                <span>Import a PDF or DOCX file for review &amp; approval.</span>
                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleResumeUpload}
                  disabled={busy}
                  style={{ marginTop: 4, fontSize: 12 }}
                />
              </label>

              <button
                type="button"
                className={`${styles.choiceCard} ${startMode === "fresh" ? styles.choiceCardActive : ""}`}
                onClick={() => setStartMode("fresh")}
              >
                <strong><Sparkles size={16} /> Start Fresh</strong>
                <span>Tell us your target role and build your Master Profile step by step.</span>
              </button>
            </div>

            {startMode === "fresh" && (
              <div style={{ display: "grid", gap: 6 }}>
                <label htmlFor="onb-target-role" style={{ fontSize: 13, fontWeight: 600 }}>
                  Target job role (optional)
                </label>
                <VoiceInput fieldKey="onboarding.targetRole" ariaLabel="Voice Input for target job role">
                  <input
                    id="onb-target-role"
                    type="text"
                    className={styles.input}
                    placeholder="e.g., Full Stack Developer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                  />
                </VoiceInput>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div className={styles.titleBlock}>
              <h2>What&apos;s your main goal?</h2>
              <p>We&apos;ll recommend templates suited to your preference. You can switch anytime.</p>
            </div>

            <div className={styles.choiceGrid}>
              <button
                type="button"
                className={`${styles.choiceCard} ${goal === "ats" ? styles.choiceCardActive : ""}`}
                onClick={() => setGoal("ats")}
              >
                <strong><Check size={16} /> Pass ATS Screening</strong>
                <span>Simple, structured layouts optimized for applicant tracking systems.</span>
              </button>

              <button
                type="button"
                className={`${styles.choiceCard} ${goal === "visual" ? styles.choiceCardActive : ""}`}
                onClick={() => setGoal("visual")}
              >
                <strong><Sparkles size={16} /> Stand Out Visually</strong>
                <span>Modern, polished templates with a stronger visual identity.</span>
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className={styles.titleBlock}>
              <h2>Find a style that feels like you.</h2>
              <p>Pick a preferred template. Resume Builder unlocks once your Master Profile reaches 20%.</p>
            </div>

            <div className={styles.tplGrid}>
              {RECOMMENDED_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`${styles.tplCard} ${selectedTemplate === tpl.id ? styles.tplCardActive : ""}`}
                  onClick={() => setSelectedTemplate(tpl.id)}
                >
                  <FileText size={16} />
                  <strong style={{ fontSize: 13 }}>{tpl.name}</strong>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {tpl.category || "ATS-Friendly"}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className={styles.titleBlock}>
              <h2>Tell us a little about yourself.</h2>
              <p>Optional: paste a short career intro, skills, or experience. Review AI improvements before accepting.</p>
            </div>
            <VoiceInput fieldKey="onboarding.aboutYourself" multiline ariaLabel="Voice Input for career intro">
              <textarea
                rows={4}
                className={styles.textarea}
                placeholder="Example: I make websites and work with React and fix bugs."
                value={introText}
                onChange={(e) => {
                  setIntroText(e.target.value);
                  setImproveError("");
                }}
              />
            </VoiceInput>

            {improveError && (
              <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--danger)" }}>
                {improveError}
              </p>
            )}

            {improvedText && (
              <div style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border-subtle)", background: "var(--bg-app)", display: "grid", gap: 8 }}>
                <strong style={{ fontSize: 13 }}>Improved Suggestion</strong>
                <textarea
                  rows={3}
                  className={styles.textarea}
                  value={improvedText}
                  onChange={(e) => setImprovedText(e.target.value)}
                />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    style={{ height: 32, fontSize: 12.5 }}
                    onClick={() => {
                      setIntroText(improvedText);
                      setImprovedText("");
                      toast?.success?.("Accepted improved text.");
                    }}
                  >
                    <Check size={13} /> Accept Improvement
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ height: 32, fontSize: 12.5 }}
                    onClick={handleImproveIntro}
                    disabled={improving}
                  >
                    <RefreshCw size={13} /> Regenerate
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ height: 32, fontSize: 12.5 }}
                    onClick={() => setImprovedText("")}
                  >
                    Keep Original
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <footer className={styles.footer}>
          {step > 1 ? (
            <button type="button" className={styles.secondaryBtn} onClick={() => setStep((s) => Math.max(1, s - 1))}>
              Back
            </button>
          ) : (
            <span />
          )}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {step === 3 && (
              <button type="button" className={styles.secondaryBtn} onClick={handleNext}>
                Skip This Step
              </button>
            )}
            {step < 4 ? (
              <button type="button" className={styles.primaryBtn} onClick={handleNext} disabled={busy}>
                Next →
              </button>
            ) : (
              <>
                {introText.trim() && (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={handleImproveIntro}
                    disabled={improving || busy}
                  >
                    {improving ? <LoaderCircle size={13} /> : <Sparkles size={13} />}
                    {improving ? " Improving..." : " Improve With AI"}
                  </button>
                )}
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => handleFinish({ extractIntoProfile: Boolean(introText.trim()) })}
                  disabled={busy}
                >
                  {introText.trim() ? "Finish & Continue" : "Skip This Step"}
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
