"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const SPEECH_LANGUAGES = [
  { code: "en", label: "English", short: "EN" },
  { code: "hi", label: "हिन्दी", short: "HI" },
  { code: "gu", label: "ગુજરાતી", short: "GU" },
];

// Shared singleton worker so the multilingual Whisper model is cached & reused across all fields
let sharedWorker = null;
const activeListeners = new Map();
let requestSeq = 0;

function getSharedWorker() {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL("./whisperWorker.js", import.meta.url), {
      type: "module",
    });
    sharedWorker.addEventListener("message", (event) => {
      const msg = event.data || {};
      if (msg.id && activeListeners.has(msg.id)) {
        activeListeners.get(msg.id)(msg);
        if (msg.type === "result" || msg.type === "error") {
          activeListeners.delete(msg.id);
        }
      } else {
        for (const cb of activeListeners.values()) cb(msg);
      }
    });
  }
  return sharedWorker;
}

/**
 * Safely insert transcribed text at the cursor position (or append) without losing
 * existing content or duplicating identical trailing text.
 */
export function insertTranscribedText(existing, incoming, selectionStart = null, selectionEnd = null) {
  const base = String(existing ?? "");
  const addition = String(incoming ?? "").trim();
  if (!addition) return base;

  const hasCursor =
    typeof selectionStart === "number" &&
    typeof selectionEnd === "number" &&
    selectionStart >= 0 &&
    selectionEnd >= selectionStart &&
    selectionEnd <= base.length;

  const before = hasCursor ? base.slice(0, selectionStart) : base;
  const after = hasCursor ? base.slice(selectionEnd) : "";

  // Prevent exact duplicate consecutive insertion
  if (before.trimEnd().endsWith(addition)) {
    return base;
  }

  const leadingSpace = before.length > 0 && !/\s$/.test(before) ? " " : "";
  const trailingSpace = after.length > 0 && !/^\s/.test(after) ? " " : "";
  return `${before}${leadingSpace}${addition}${trailingSpace}${after}`;
}

async function decodeBlobToMono16k(blob) {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const tempCtx = new AudioCtx({ sampleRate: 16000 });
  try {
    const decoded = await tempCtx.decodeAudioData(arrayBuffer);
    if (decoded.sampleRate === 16000 && decoded.numberOfChannels === 1) {
      return decoded.getChannelData(0).slice();
    }
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    await tempCtx.close().catch(() => null);
  }
}

export function useLocalTranscription({ onTranscript, initialLanguage = "en" } = {}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [status, setStatus] = useState("idle");
  // idle | requesting-permission | loading-model | recording | processing | done | denied | unsupported | error
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [device, setDevice] = useState("");

  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelledRef = useRef(false);
  const lastBlobRef = useRef(null);
  const activeReqIdRef = useRef(0);

  const releaseMedia = useCallback(() => {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      // ignore stop errors
    }
    recorderRef.current = null;
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    cancelledRef.current = true;
    releaseMedia();
    if (activeReqIdRef.current) {
      activeListeners.delete(activeReqIdRef.current);
      activeReqIdRef.current = 0;
    }
  }, [releaseMedia]);

  const transcribeBlob = useCallback(async (blob, lang) => {
    const worker = getSharedWorker();
    if (!worker) {
      setStatus("unsupported");
      setErrorMessage("Your browser does not support local Web Worker transcription.");
      return;
    }
    const reqId = ++requestSeq;
    activeReqIdRef.current = reqId;
    setStatus("processing");
    setErrorMessage("");

    try {
      const audio = await decodeBlobToMono16k(blob);
      if (cancelledRef.current) return;

      activeListeners.set(reqId, (msg) => {
        if (cancelledRef.current) return;
        if (msg.type === "status") {
          setStatus(msg.status === "loading-model" ? "loading-model" : "processing");
          if (msg.device) setDevice(msg.device);
        } else if (msg.type === "progress") {
          setStatus("loading-model");
          setProgress(msg.progress || 0);
        } else if (msg.type === "ready") {
          setProgress(100);
          if (msg.device) setDevice(msg.device);
        } else if (msg.type === "result") {
          activeReqIdRef.current = 0;
          setStatus("done");
          if (msg.text) onTranscript?.(msg.text);
        } else if (msg.type === "error") {
          activeReqIdRef.current = 0;
          setStatus("error");
          setErrorMessage(msg.message || "Transcription failed. Please retry.");
        }
      });

      worker.postMessage({ type: "transcribe", id: reqId, audio, language: lang });
    } catch (err) {
      activeReqIdRef.current = 0;
      setStatus("error");
      setErrorMessage(err?.message || "Unable to decode recorded audio.");
    }
  }, [onTranscript]);

  const start = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("unsupported");
      setErrorMessage("Microphone recording is not supported in this browser.");
      return;
    }

    cancelledRef.current = false;
    chunksRef.current = [];
    setErrorMessage("");
    setStatus("requesting-permission");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const wasCancelled = cancelledRef.current;
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        if (wasCancelled) return;
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        chunksRef.current = [];
        if (blob.size > 0) {
          lastBlobRef.current = blob;
          void transcribeBlob(blob, language);
        } else {
          setStatus("idle");
        }
      };

      recorder.start();
      setStatus("recording");
    } catch (err) {
      releaseMedia();
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setStatus("denied");
        setErrorMessage("Microphone permission denied. Allow microphone access in browser settings to dictate.");
      } else {
        setStatus("error");
        setErrorMessage(err?.message || "Unable to access microphone.");
      }
    }
  }, [language, releaseMedia, transcribeBlob]);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    chunksRef.current = [];
    if (activeReqIdRef.current) {
      activeListeners.delete(activeReqIdRef.current);
      activeReqIdRef.current = 0;
    }
    releaseMedia();
    setStatus("idle");
    setErrorMessage("");
  }, [releaseMedia]);

  const retry = useCallback(() => {
    cancelledRef.current = false;
    if (lastBlobRef.current) {
      void transcribeBlob(lastBlobRef.current, language);
    } else {
      void start();
    }
  }, [language, start, transcribeBlob]);

  return {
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
  };
}
