"use client";

import { useCallback, useEffect, useRef } from "react";
import { Loader2, Mic, RotateCcw, Square, X } from "lucide-react";
import {
  insertTranscribedText,
  SPEECH_LANGUAGES,
  useLocalTranscription,
} from "@/lib/speech/useLocalTranscription";
import s from "./SpeechMicControl.module.css";

/**
 * Reusable local in-browser Whisper microphone control (English, Hindi, Gujarati).
 * Zero server audio uploads; never auto-submits or triggers AI processing.
 */
export default function SpeechMicControl({
  value = "",
  onChange,
  inputRef,
  ariaLabel = "Dictate with microphone",
  disabled = false,
  className = "",
}) {
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const handleTranscript = useCallback(
    (text) => {
      const el = inputRef?.current;
      const start = el && typeof el.selectionStart === "number" ? el.selectionStart : null;
      const end = el && typeof el.selectionEnd === "number" ? el.selectionEnd : null;
      const nextValue = insertTranscribedText(valueRef.current, text, start, end);
      onChange?.(nextValue);
      if (el) {
        requestAnimationFrame(() => el.focus());
      }
    },
    [inputRef, onChange]
  );

  const {
    language,
    setLanguage,
    status,
    progress,
    errorMessage,
    device,
    start,
    stop,
    cancel,
    retry,
  } = useLocalTranscription({ onTranscript: handleTranscript });

  const isRecording = status === "recording";
  const isBusy = status === "requesting-permission" || status === "loading-model" || status === "processing";

  return (
    <div className={`${s.wrap} ${className}`}>
      <select
        aria-label="Dictation language"
        className={s.langSelect}
        value={language}
        disabled={disabled || isRecording || isBusy}
        onChange={(e) => setLanguage(e.target.value)}
      >
        {SPEECH_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>

      {isRecording ? (
        <button
          type="button"
          className={`${s.micBtn} ${s.micBtnRecording}`}
          aria-label="Stop recording"
          onClick={stop}
        >
          <span className={s.pulseDot} aria-hidden="true" />
          <Square size={12} aria-hidden="true" />
          <span>Stop</span>
        </button>
      ) : (
        <button
          type="button"
          className={s.micBtn}
          aria-label={ariaLabel}
          disabled={disabled || isBusy}
          onClick={start}
          title="Local in-browser speech-to-text (no audio uploaded)"
        >
          {isBusy ? (
            <Loader2 size={14} className={s.spin} aria-hidden="true" />
          ) : (
            <Mic size={14} aria-hidden="true" />
          )}
          <span>
            {status === "requesting-permission"
              ? "Allow mic…"
              : status === "loading-model"
                ? `Loading ${progress}%`
                : status === "processing"
                  ? "Transcribing…"
                  : "Dictate"}
          </span>
        </button>
      )}

      {(isRecording || isBusy) && (
        <button
          type="button"
          className={s.micBtn}
          aria-label="Cancel dictation"
          onClick={cancel}
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}

      {status === "done" && (
        <span className={s.statusPill} role="status">
          Transcribed{device ? ` (${device.toUpperCase()})` : ""}
        </span>
      )}

      {(status === "error" || status === "denied" || status === "unsupported") && (
        <>
          <span className={s.errorText} role="alert">
            {errorMessage}
          </span>
          {status === "error" && (
            <button type="button" className={s.micBtn} aria-label="Retry transcription" onClick={retry}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
