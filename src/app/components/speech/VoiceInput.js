"use client";

import { Children, isValidElement, useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Mic, MicOff } from "lucide-react";
import { useSpeechToTextConfig } from "@/context/Website";
import {
  inferSpeechFieldKey,
  isExcludedSpeechRoute,
  isSpeechToTextEnabled,
} from "@/lib/speech/registry.mjs";
import s from "./VoiceInput.module.css";

export const VOICE_LANGUAGES = [
  { code: "en-US", short: "EN", label: "English" },
  { code: "hi-IN", short: "HI", label: "Hindi (हिन्दी)" },
  { code: "gu-IN", short: "GU", label: "Gujarati (ગુજરાતી)" },
];

const LANG_STORAGE_KEY = "careersphere:speech-lang";
const LANG_SYNC_EVENT = "careersphere:speech-lang-change";

const EXCLUDED_TYPES = new Set([
  "password",
  "email",
  "number",
  "date",
  "datetime-local",
  "month",
  "week",
  "time",
  "tel",
  "url",
  "checkbox",
  "radio",
  "file",
  "hidden",
  "range",
  "color",
  "submit",
  "button",
  "reset",
]);

function readStoredLanguage() {
  if (typeof window === "undefined") return "en-US";
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (VOICE_LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return "en-US";
}

function inspectChildProps(children) {
  let excluded = false;
  let multiline = false;
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const tag = typeof child.type === "string" ? child.type.toLowerCase() : "";
    if (tag === "textarea") {
      multiline = true;
      excluded = false;
      return;
    }
    if (tag === "input") {
      const type = String(child.props?.type || "text").toLowerCase();
      const autoComplete = String(child.props?.autoComplete || "").toLowerCase();
      excluded =
        EXCLUDED_TYPES.has(type) ||
        autoComplete === "one-time-code" ||
        autoComplete.includes("password");
    }
  });
  return { excluded, multiline };
}

function writeDomValue(el, nextValue) {
  if (!el) return;
  const proto =
    el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function joinTranscript(base, finalText, interimText) {
  return [base, finalText, interimText].filter(Boolean).join(" ").trim();
}

function describeSpeechError(code) {
  if (code === "not-allowed") {
    return {
      title: `Microphone or speech recognition access was denied (${code}).`,
      detail: "Allow microphone access in your browser site settings and system privacy settings.",
    };
  }
  if (code === "service-not-allowed") {
    return {
      title: `The browser's speech recognition service is unavailable (${code}).`,
      detail: "Verify Chrome speech recognition is allowed and not blocked by policy.",
    };
  }
  if (code === "audio-capture") {
    return {
      title: `No accessible microphone was detected (${code}).`,
      detail: "Check that a microphone is connected and selected in your browser and OS settings.",
    };
  }
  if (code === "network") {
    return {
      title: `Speech recognition encountered a network error (${code}).`,
      detail: "Check your internet connection and try again.",
    };
  }
  if (code === "no-speech") {
    return {
      title: `No speech was detected (${code}).`,
      detail: "Speak clearly into your microphone and try again.",
    };
  }
  return {
    title: `Speech recognition stopped (${code}).`,
    detail: "Click the microphone icon to try again.",
  };
}

/**
 * Reusable speech-to-text microphone control matching DashboardChat's circular mic button.
 * Reuses the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with
 * `continuous = true`, `interimResults = true`, and English / Hindi / Gujarati support.
 *
 * Works in two modes:
 * 1. Wrapper mode: `<VoiceInput multiline><textarea ... /></VoiceInput>`
 *    (auto-detects the child input/textarea and appends live transcript without overwriting).
 * 2. Standalone mode: `<VoiceInput standalone value={...} onChange={...} inputRef={...} />`
 *    (used inside custom toolbars like DashboardChat).
 */
export default function VoiceInput({
  children,
  value,
  onChange,
  inputRef,
  multiline,
  disabled = false,
  standalone = false,
  ariaLabel = "Voice Input",
  className = "",
  onAlert,
  onListeningChange,
  defaultLanguage,
  fieldKey,
  enabled = true,
}) {
  const pathname = usePathname() || "";
  const speechConfig = useSpeechToTextConfig();
  const childInfoEarly = standalone ? { excluded: false, multiline: false } : inspectChildProps(children);
  const resolvedIsLongText = multiline !== undefined ? Boolean(multiline) : childInfoEarly.multiline || Boolean(standalone);
  const resolvedFieldKey = fieldKey || inferSpeechFieldKey(pathname, ariaLabel, resolvedIsLongText);
  const policyEnabled = enabled &&
    !isExcludedSpeechRoute(pathname) &&
    isSpeechToTextEnabled(speechConfig, resolvedFieldKey, { isLongText: resolvedIsLongText });

  const wrapRef = useRef(null);
  const recognitionRef = useRef(null);
  const intentionalStopRef = useRef(false);
  const speechBaseRef = useRef("");
  const speechFinalRef = useRef("");
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onAlertRef = useRef(onAlert);

  const [listening, setListening] = useState(false);
  const [alert, setAlert] = useState(null);
  const [language, setLanguage] = useState(() => defaultLanguage || "en-US");
  const childInfo = standalone ? { excluded: false, multiline: false } : inspectChildProps(children);
  const excluded = childInfo.excluded;

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onAlertRef.current = onAlert;
  }, [onAlert]);

  useEffect(() => {
    onListeningChange?.(listening);
  }, [listening, onListeningChange]);

  useEffect(() => {
    const sync = () => setLanguage(readStoredLanguage());
    if (!defaultLanguage) {
      queueMicrotask(sync);
    }
    window.addEventListener(LANG_SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LANG_SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [defaultLanguage]);

  const getTargetElement = useCallback(() => {
    if (inputRef?.current) return inputRef.current;
    if (wrapRef.current) {
      return wrapRef.current.querySelector("textarea, input");
    }
    return null;
  }, [inputRef]);

  // If the user types manually while recording, keep the latest text as the new base.
  useEffect(() => {
    if (!listening) return;
    const el = getTargetElement();
    if (!el) return;
    const handleManualInput = (event) => {
      if (!event.isTrusted) return;
      speechBaseRef.current = (el.value || "").trim();
      speechFinalRef.current = "";
    };
    el.addEventListener("input", handleManualInput);
    return () => el.removeEventListener("input", handleManualInput);
  }, [listening, getTargetElement]);

  // Stop recording cleanly if an admin disables this field or global Speech-to-Text.
  useEffect(() => {
    if (policyEnabled || !listening) return;
    intentionalStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    queueMicrotask(() => setListening(false));
  }, [policyEnabled, listening]);

  useEffect(() => {
    return () => {
      intentionalStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stop errors on unmount
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const reportAlert = useCallback((nextAlert) => {
    if (onAlertRef.current) {
      onAlertRef.current(nextAlert);
    } else {
      setAlert(nextAlert);
    }
  }, []);

  const applyValue = useCallback(
    (nextValue) => {
      if (onChangeRef.current) {
        onChangeRef.current(nextValue);
        return;
      }
      const el = getTargetElement();
      if (el) {
        writeDomValue(el, nextValue);
      }
    },
    [getTargetElement]
  );

  const cycleLanguage = useCallback(() => {
    const idx = VOICE_LANGUAGES.findIndex((l) => l.code === language);
    const next = VOICE_LANGUAGES[(idx + 1) % VOICE_LANGUAGES.length].code;
    setLanguage(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event(LANG_SYNC_EVENT));
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const handleToggle = useCallback(() => {
    if (disabled) return;

    if (listening) {
      intentionalStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stop errors
        }
        recognitionRef.current = null;
      }
      setListening(false);
      return;
    }

    if (typeof window === "undefined" || !window.isSecureContext) {
      reportAlert({
        title: "Live speech recognition requires a secure context (HTTPS or localhost).",
        detail: "Open CareerSphere over localhost or HTTPS to use voice input.",
      });
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      reportAlert({
        title: "Live speech recognition is not supported in this browser.",
        detail: "Please use Google Chrome, Microsoft Edge, or Safari, or type your text directly.",
      });
      return;
    }

    reportAlert(null);

    if (recognitionRef.current) {
      intentionalStopRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }

    const el = getTargetElement();
    const currentText =
      typeof valueRef.current === "string"
        ? valueRef.current
        : el && typeof el.value === "string"
          ? el.value
          : "";

    intentionalStopRef.current = false;
    speechBaseRef.current = currentText.trim();
    speechFinalRef.current = "";

    const recognition = new SpeechRecognition();
    recognition.lang = language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const chunk = res?.[0]?.transcript || "";
        if (!chunk) continue;
        if (res.isFinal) {
          speechFinalRef.current = [speechFinalRef.current, chunk.trim()].filter(Boolean).join(" ");
        } else {
          interim = [interim, chunk.trim()].filter(Boolean).join(" ");
        }
      }

      const combined = joinTranscript(speechBaseRef.current, speechFinalRef.current, interim);
      applyValue(combined);
    };

    recognition.onerror = (event) => {
      const code = event?.error || "unknown";
      if (code === "aborted" && intentionalStopRef.current) {
        return;
      }
      if (code !== "aborted") {
        reportAlert(describeSpeechError(code));
      }
      recognitionRef.current = null;
      setListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      const target = getTargetElement();
      if (target) {
        try {
          target.focus();
        } catch {
          // ignore focus errors
        }
      }
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      reportAlert({
        title: "Could not start microphone recording.",
        detail: "Please try clicking the microphone icon again.",
      });
    }
  }, [disabled, listening, language, getTargetElement, applyValue, reportAlert]);

  if (!policyEnabled) {
    return standalone ? null : children;
  }

  const langObj = VOICE_LANGUAGES.find((l) => l.code === language) || VOICE_LANGUAGES[0];
  const isMultiline = multiline !== undefined ? Boolean(multiline) : childInfo.multiline;

  const buttonGroup = (
    <>
      <button
        type="button"
        data-composer-btn="true"
        data-voice-lang={language}
        className={s.langBtn}
        disabled={disabled || listening}
        onClick={cycleLanguage}
        title={`Dictation language: ${langObj.label}. Click to switch (English / Hindi / Gujarati).`}
        aria-label={`Dictation language ${langObj.label}. Click to switch language`}
      >
        {langObj.short}
      </button>
      <button
        type="button"
        data-composer-btn="true"
        data-voice-mic="true"
        className={`${s.micBtn} ${listening ? s.micBtnListening : ""}`}
        data-active={listening ? "true" : undefined}
        title={listening ? "Stop recording" : `${ariaLabel} (${langObj.label})`}
        aria-label={listening ? "Stop recording" : `${ariaLabel} (${langObj.label})`}
        aria-pressed={listening}
        disabled={disabled}
        onClick={handleToggle}
      >
        {listening ? <MicOff size={isMultiline || standalone ? 18 : 16} strokeWidth={2} /> : <Mic size={isMultiline || standalone ? 18 : 16} strokeWidth={2} />}
      </button>
    </>
  );

  if (standalone) {
    return (
      <span className={`${s.standaloneWrap} ${className}`}>
        {buttonGroup}
      </span>
    );
  }

  return (
    <span
      ref={wrapRef}
      className={`${s.fieldWrap} ${className}`}
      data-multiline={isMultiline ? "true" : undefined}
    >
      {children}
      {!excluded && (
        <span
          className={`${s.controls} ${isMultiline ? s.controlsMultiline : s.controlsInline}`}
          data-listening={listening ? "true" : undefined}
        >
          {buttonGroup}
        </span>
      )}
      {!onAlert && alert && (
        <span className={s.alert} role="alert">
          <span>
            <strong>{alert.title}</strong> {alert.detail}
          </span>
          <button type="button" className={s.alertClose} onClick={() => setAlert(null)}>
            Dismiss
          </button>
        </span>
      )}
    </span>
  );
}
