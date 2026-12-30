"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Mic, Square, X } from "lucide-react";
import { useSpeechToTextConfig } from "@/context/Website";
import {
  inferSpeechFieldKey,
  isExcludedSpeechRoute,
  isSpeechToTextEnabled,
} from "@/lib/speech/registry.mjs";
import { VOICE_LANGUAGES } from "./VoiceInput";
import s from "./ChatInputBox.module.css";

const LANG_STORAGE_KEY = "careersphere:speech-lang";
const BAR_COUNT = 28;

export interface ChatInputBoxProps {
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit?: () => void;
  fieldKey?: string;
  disabled?: boolean;
  ariaLabel?: string;
  onAlert?: (alert: { title: string; detail: string } | null) => void;
  onRecordingChange?: (recording: boolean) => void;
  children?: React.ReactNode;
}

function getStoredLang(): string {
  if (typeof window === "undefined") return "en-US";
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && VOICE_LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return "en-US";
}

function joinTranscript(base: string, finalText: string, interimText: string): string {
  return [base, finalText, interimText].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

function describeError(code: string): { title: string; detail: string } {
  if (code === "not-allowed") {
    return {
      title: `Microphone access denied (${code}).`,
      detail: "Allow microphone access in your browser site settings and OS privacy settings.",
    };
  }
  if (code === "audio-capture") {
    return {
      title: `No microphone detected (${code}).`,
      detail: "Connect or select an active microphone and try again.",
    };
  }
  if (code === "network") {
    return {
      title: `Speech recognition network error (${code}).`,
      detail: "Check your internet connection and retry.",
    };
  }
  if (code === "no-speech") {
    return {
      title: `No speech detected (${code}).`,
      detail: "Speak clearly into your microphone and try again.",
    };
  }
  return {
    title: `Speech recognition stopped (${code}).`,
    detail: "Click the microphone icon to record again.",
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0?: { transcript?: string };
  }>;
}

export default function ChatInputBox({
  value,
  onChange,
  onSubmit,
  fieldKey,
  disabled = false,
  ariaLabel = "Voice Input",
  onAlert,
  onRecordingChange,
  children,
}: ChatInputBoxProps) {
  const pathname = usePathname() || "";
  const speechConfig = useSpeechToTextConfig();
  const resolvedKey = fieldKey || inferSpeechFieldKey(pathname, ariaLabel, true);
  const isSpeechEnabled =
    !isExcludedSpeechRoute(pathname) &&
    isSpeechToTextEnabled(speechConfig, resolvedKey, { isLongText: true });

  const [recording, setRecording] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [language, setLanguage] = useState<string>("en-US");
  const [levels, setLevels] = useState<number[]>(() => Array(BAR_COUNT).fill(0.15));

  const valueRef = useRef(value);
  const baseTextRef = useRef("");
  const finalTextRef = useRef("");
  const interimTextRef = useRef("");
  const pendingActionRef = useRef<"none" | "stop" | "send" | "cancel">("none");
  const sentOnceRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    queueMicrotask(() => setLanguage(getStoredLang()));
  }, []);

  useEffect(() => {
    onRecordingChange?.(recording);
  }, [recording, onRecordingChange]);

  const releaseAudio = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevels(Array(BAR_COUNT).fill(0.15));
  }, []);

  const stopRecognitionInstance = useCallback((abort = false) => {
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      if (abort) rec.abort();
      else rec.stop();
    } catch {
      // ignore stop errors
    }
  }, []);

  useEffect(() => {
    return () => {
      pendingActionRef.current = "cancel";
      stopRecognitionInstance(true);
      recognitionRef.current = null;
      releaseAudio();
    };
  }, [releaseAudio, stopRecognitionInstance]);

  const finalize = useCallback(
    (action: "stop" | "send" | "cancel") => {
      releaseAudio();
      recognitionRef.current = null;
      setFinalizing(false);
      setRecording(false);

      if (action === "cancel") {
        // Restore text prior to this recording without modifying existing content.
        onChange(baseTextRef.current);
        return;
      }

      const full = joinTranscript(baseTextRef.current, finalTextRef.current, interimTextRef.current);
      onChange(full);

      if (action === "send" && !sentOnceRef.current) {
        sentOnceRef.current = true;
        queueMicrotask(() => onSubmit?.());
      }
    },
    [onChange, onSubmit, releaseAudio]
  );

  const cycleLanguage = useCallback(() => {
    const idx = VOICE_LANGUAGES.findIndex((l) => l.code === language);
    const next = VOICE_LANGUAGES[(idx + 1) % VOICE_LANGUAGES.length].code;
    setLanguage(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, [language]);

  const startRecording = useCallback(async () => {
    if (disabled || recording || !isSpeechEnabled) return;

    if (typeof window === "undefined" || !window.isSecureContext) {
      onAlert?.({
        title: "Live speech recognition requires HTTPS or localhost.",
        detail: "Open CareerSphere over localhost or HTTPS to dictate.",
      });
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      onAlert?.({
        title: "Live speech recognition is not supported in this browser.",
        detail: "Please use Google Chrome, Microsoft Edge, or Safari.",
      });
      return;
    }

    onAlert?.(null);
    baseTextRef.current = valueRef.current.trim();
    finalTextRef.current = "";
    interimTextRef.current = "";
    pendingActionRef.current = "none";
    sentOnceRef.current = false;

    // 1. Start Web Audio API analyser for real-time microphone volume waveform.
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const AudioCtx = win.AudioContext || win.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            if (!audioCtxRef.current) return;
            analyser.getByteFrequencyData(data);
            const nextBars: number[] = [];
            for (let i = 0; i < BAR_COUNT; i += 1) {
              const bin = data[i % data.length] || 0;
              nextBars.push(Math.max(0.14, Math.min(1, bin / 220)));
            }
            setLevels(nextBars);
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      }
    } catch {
      // Waveform gracefully degrades if getUserMedia is unavailable while SpeechRecognition proceeds.
    }

    // 2. Start native Web Speech API continuous recognition.
    const recognition = new SR();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const chunk = (res?.[0]?.transcript || "").trim();
        if (!chunk) continue;
        if (res.isFinal) {
          finalTextRef.current = [finalTextRef.current, chunk].filter(Boolean).join(" ");
        } else {
          interim = [interim, chunk].filter(Boolean).join(" ");
        }
      }
      interimTextRef.current = interim;
    };

    recognition.onerror = (event) => {
      const code = event?.error || "unknown";
      if (pendingActionRef.current === "cancel") return;
      if (code !== "aborted") {
        onAlert?.(describeError(code));
      }
      const action = pendingActionRef.current === "none" ? "stop" : pendingActionRef.current;
      finalize(action);
    };

    recognition.onend = () => {
      const action = pendingActionRef.current === "none" ? "stop" : pendingActionRef.current;
      finalize(action);
    };

    recognitionRef.current = recognition;
    setRecording(true);
    try {
      recognition.start();
    } catch {
      releaseAudio();
      recognitionRef.current = null;
      setRecording(false);
      onAlert?.({
        title: "Could not start speech recognition.",
        detail: "Please check microphone permissions and retry.",
      });
    }
  }, [disabled, recording, isSpeechEnabled, language, onAlert, finalize, releaseAudio]);

  const handleAction = useCallback(
    (action: "stop" | "send" | "cancel") => {
      if (!recording || finalizing) return;
      pendingActionRef.current = action;
      setFinalizing(true);
      if (recognitionRef.current) {
        stopRecognitionInstance(action === "cancel");
        // Safety fallback in case onend does not fire within 900ms.
        setTimeout(() => {
          if (recognitionRef.current) finalize(action);
        }, 900);
      } else {
        finalize(action);
      }
    },
    [recording, finalizing, stopRecognitionInstance, finalize]
  );

  const langObj = VOICE_LANGUAGES.find((l) => l.code === language) || VOICE_LANGUAGES[0];

  const micButton = isSpeechEnabled ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <button
        type="button"
        className={s.langPill}
        onClick={cycleLanguage}
        disabled={disabled}
        title={`Dictation language: ${langObj.label}. Click to switch (English / Hindi / Gujarati).`}
        aria-label={`Dictation language ${langObj.label}. Click to switch`}
      >
        {langObj.short}
      </button>
      <button
        type="button"
        data-voice-mic="true"
        className={s.micTrigger}
        onClick={startRecording}
        disabled={disabled}
        aria-label={`${ariaLabel} (${langObj.label})`}
        title={`${ariaLabel} (${langObj.label})`}
      >
        <Mic size={18} strokeWidth={2} />
      </button>
    </span>
  ) : null;

  if (recording) {
    return (
      <div className={s.bar} role="region" aria-label="Voice recording active">
        <button
          type="button"
          className={s.cancelBtn}
          aria-label="Cancel recording"
          title="Cancel recording"
          disabled={finalizing}
          onClick={() => handleAction("cancel")}
        >
          <X size={18} strokeWidth={2.2} />
        </button>

        <div className={s.waveArea} aria-hidden="true">
          {levels.map((level, idx) => (
            <span
              key={idx}
              className={s.waveBar}
              style={{ height: `${Math.round(6 + level * 26)}px` }}
            />
          ))}
        </div>

        <div className={s.rightActions}>
          <button
            type="button"
            className={s.stopBtn}
            aria-label="Stop recording"
            title="Stop recording and insert text"
            disabled={finalizing}
            onClick={() => handleAction("stop")}
          >
            <Square size={14} fill="currentColor" strokeWidth={0} />
          </button>
          {onSubmit && (
            <button
              type="button"
              className={s.sendBtn}
              aria-label="Send transcribed message"
              title="Finish and send"
              disabled={finalizing}
              onClick={() => handleAction("send")}
            >
              <ArrowUp size={18} strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return <>{children || micButton}</>;
}
