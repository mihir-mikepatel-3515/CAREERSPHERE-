
"use client";

import { getCurrentMember } from "@/lib/memberAuth";
import { useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Lightbulb,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { extractProfileFromText } from "@/lib/profileExtraction";
import VoiceInput from "@/app/components/speech/VoiceInput";
import styles from "./AIProfileAssistant.module.css";

export default function AIProfileAssistant({ onAnalyze, aiSelection, composerToolbar, providerStatus, placeholder }) {
  const controller = useRef(null);
  const draftKey = "careersphere-ai-draft-text-" + (getCurrentMember()?.id || "anonymous");
  const [description, setDescription] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return sessionStorage.getItem(draftKey) || "";
    } catch {
      return "";
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (!description.trim() || loading) return;

    setError("");
    setSuccess("");

    try {
      setLoading(true);

      controller.current = new AbortController();
      const extraction = await extractProfileFromText(description, aiSelection, controller.current.signal);
      const proposals = extraction.proposals;

      if (!proposals.length) {
        setError("No profile suggestions were found.");
        return;
      }

      if (typeof onAnalyze !== "function") {
        throw new Error("Profile review handler is not connected yet.");
      }

      await onAnalyze(proposals, "AI_TEXT");

      setSuccess(
        `${proposals.length} suggestions are ready for your review.${
          extraction.provider === "rules" ? " Local rules only (no AI)." : extraction.fallbackUsed
            ? ` Generated with ${extraction.provider} fallback.`
            : ""
        }`
      );
      setDescription("");
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
    } 
    catch (error) {
      const msg = error.name === "AbortError" ? "Analysis cancelled." : error?.message || "Unable to analyze your information.";
      setError(`${msg} Your entered text is preserved so you can retry without retyping.`);
    } 
    finally {
      setLoading(false);
    }
  }

  return (
    <section className={`cs-ai-assistant ${styles.assistant}`}>
      <div className="cs-ai-top">
        <div className="cs-ai-icon">
          <Sparkles size={23} />
        </div>

        <div>
          <span className="cs-ai-label">
            AI POWERED PROFILE BUILDER
          </span>

          <h2>Tell us about your career</h2>

          <p>
            Write naturally. No need to fill individual fields.
            Your career information will be organized into
            profile suggestions.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <label htmlFor="ai-career-description">
          Your career information
        </label>

        <div className={styles.composer}>
          <VoiceInput
            value={description}
            onChange={(nextVal) => {
              setDescription(nextVal);
              setError("");
              setSuccess("");
              try {
                sessionStorage.setItem(draftKey, nextVal);
              } catch {
                // Ignore
              }
            }}
            multiline
            disabled={loading}
            ariaLabel="Voice Input for career information"
          >
            <textarea
              id="ai-career-description"
              className={styles.textarea}
              value={description}
              onChange={(event) => {
                const nextVal = event.target.value;
                setDescription(nextVal);
                setError("");
                setSuccess("");
                try {
                  sessionStorage.setItem(draftKey, nextVal);
                } catch {
                  // Ignore
                }
              }}
              placeholder={placeholder || "Example: I completed my Bachelor's degree in Computer Science in 2014. Later, I completed my Master's degree in Poland. I have experience working as a supervisor from 2021 to 2024. My technical skills include HTML, CSS, JavaScript and React..."}
              rows={7}
              maxLength={15000}
              disabled={loading}
            />
          </VoiceInput>
          {loading && <button type="button" className="cs-ai-hub-refresh" onClick={() => controller.current?.abort()}>Cancel analysis</button>}

          <div className={styles.toolbar}>
            <div className={styles.pickers}>{composerToolbar}</div>
            <div className={styles.actions}>
              <span className={styles.counter}>{description.length.toLocaleString()}/15,000</span>
              <button
                type="submit"
                className={`cs-ai-submit ${styles.submit}`}
                disabled={!description.trim() || loading}
              >
                {loading ? (
                  <>
                    <LoaderCircle size={17} className="cs-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    {error ? "Retry analysis" : "Analyze My Information"}
                    <Send size={15} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {providerStatus?.message && (
        <p className={providerStatus.error ? styles.providerError : styles.providerNote} role={providerStatus.error ? "alert" : undefined}>
          {providerStatus.message}
        </p>
      )}

      {error && (
        <div className="cs-ai-message error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="cs-ai-message success">
          <CheckCircle2 size={17} />
          <span>{success}</span>
        </div>
      )}

      <div className="cs-ai-hint">
        <Lightbulb size={17} />

        <p>
          Mention education, employment, skills, projects,
          certifications and achievements in any order.
          You will review all suggested changes before saving.
        </p>
      </div>
    </section>
  );
}
