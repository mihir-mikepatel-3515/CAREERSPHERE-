"use client";
import { useCallback } from "react";
import {memberRequest} from "@/app/components/ai/memberRequest";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  BriefcaseBusiness,
  FileText,
  LoaderCircle,
  Mic,
  MicOff,
  PenLine,
  Plus,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import AIProviderPicker from "@/app/components/ai/AIProviderPicker";
import DataMismatchModal from "@/app/components/common/DataMismatchModal";
import { detectDataMismatches } from "@/lib/dataMismatch";
import {
  createProfileProposals,
  prepareApprovedProfile,
  getProfileCompletionDetails,
  getProfileData,
  commitApprovedProfile,
} from "@/lib/profileManager";
import { extractProfileFromDocument, extractProfileFromText } from "@/lib/profileExtraction";
import {
  canonicalSkill,
  detectRemovalProposals,
  orderedSkills,
  skillOrderRequest,
  filterAndClassifyProposals,
} from "@/lib/profileSemantic";
import { getCurrentMember } from "@/lib/memberAuth";
import { latestProfileState } from "@/lib/supabase/userDataSync";
import ProposalCard, { issueFor } from "./ProposalCard";
import DataApprovalModal, { buildInitialItem } from "./DataApprovalModal";
import { normalizeProposal } from "@/lib/approvalFields.mjs";
import s from "./Focus.module.css";

const MAX_WORDS = 5000;
const PLACEHOLDER =
  "Describe your career background, work experience, education, skills, projects, or achievements. You can also paste information from your existing resume...";

const FALLBACK_AGENTS = [
  { id: "", label: "Auto AI (Recommended)", status: "connected", badge: "Auto", disabled: false },
  { id: "rules", label: "Templates & Rules", status: "connected", badge: "Offline", disabled: false },
];

const SAMPLE_BACKGROUND =
  "My name is Aarav Mehta. Email: aarav.mehta@example.com. Phone: +91 9876543210. " +
  "I am based in Bengaluru, India. Headline: Full Stack Software Engineer. " +
  "I work as a Software Engineer at TechNova Solutions from 2022 to present. " +
  "I earned a BTech in Computer Science from National Institute of Technology in 2022. " +
  "My technical skills include React, TypeScript, Node.js, PostgreSQL, and Next.js. " +
  "I built CareerTrack - a web app that helps graduates organize job applications. " +
  "I speak English and Hindi.";

const wordCount = (text) =>
  typeof text === "string" && text.trim() ? text.trim().split(/\s+/).length : 0;

function parseJobSearchIntent(text) {
  const clean = String(text || "").trim();
  const match = clean.match(/^(?:find|search|show|get|look for)\s+(.+?)\s+jobs?(?:\s+in\s+(.+))?$/i);
  if (!match) return null;
  return {
    q: match[1].replace(/\bmatching my experience\b/i, "").trim(),
    location: (match[2] || "").trim(),
  };
}

export const ReviewContext = createContext(null);

export default function DashboardChat({
  onProfileUpdated,
  onLoginState,
  reviewing = false,
  embedded = false,
  sectionRef,
}) {
  const [proposals, setProposals] = useContext(ReviewContext);
  const saving = useRef(false);
  const valid = proposals.filter((item) => !item.saved && !issueFor(item));
  const pendingReview = !embedded && !reviewing && proposals.some(item => item._uiKey && !item.saved);

  const [input, setInput] = useState("");
  const [agent, setAgent] = useState("");
  const [availableAgents, setAvailableAgents] = useState(FALLBACK_AGENTS);
  const [entryMode, setEntryMode] = useState("text");
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processingPhase, setProcessingPhase] = useState("");
  const [error, setError] = useState("");
  const [profileError, setProfileError] = useState(null);
  const [improving, setImproving] = useState(false);
  const [improveError, setImproveError] = useState("");
  const [improveReview, setImproveReview] = useState(null);
  const [improveUndo, setImproveUndo] = useState(null);
  const [micAlert, setMicAlert] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [mismatchState, setMismatchState] = useState(null);
  const [jobMatches, setJobMatches] = useState(null);
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editValue, setEditValue] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef(null);
  const attachInputRef = useRef(null);
  const pdfInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const intentionalStopRef = useRef(false);
  const speechBaseRef = useRef("");
  const speechFinalRef = useRef("");
  const lastProfileLoadRef = useRef(0);

  const words = wordCount(input);
  const overLimit = words > MAX_WORDS;
  const wordTone = words >= MAX_WORDS ? "red" : words >= 4500 ? "amber" : "normal";

  const loadStored=useCallback(async()=>{
    let profile;
    await latestProfileState(getCurrentMember()?.id, value => { profile = value; });
    return profile;
  },[]);
  const loadApproved=useCallback(async()=>{
    lastProfileLoadRef.current = Date.now();
    const returning=await latestProfileState(getCurrentMember()?.id);
    onLoginState?.(returning);
    setProfileError(null);
    return getProfileData();
  },[onLoginState]);

  const handleProfileLoadFailure = useCallback((err) => {
    if (err?.code === "SESSION_CHANGED") return;
    const isAuthError = err?.status === 401 || err?.code === "AUTH_REQUIRED";
    setProfileError({
      message: isAuthError
        ? "Your session expired. Please sign in again."
        : "Could not load your profile right now.",
      isAuthError,
    });
  }, []);

  const handleSignInAgain = useCallback(() => {
    try {
      const uid = getCurrentMember()?.id || "guest";
      if (input.trim()) {
        window.sessionStorage.setItem(`careersphere-composer-draft-${uid}`, input);
      }
    } catch {
      // ignore storage errors
    }
    window.location.href = "/login?next=%2Fcandidate%2Fdashboard";
  }, [input]);

  const handleImproveText = useCallback(async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const trimmed = input.trim();
    if (!trimmed || overLimit || improving || loading) return;
    setImproveReview(null);
    setImproving(true);
    setImproveError("");
    try {
      const res = await fetch("/api/resume/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(120_000),
        body: JSON.stringify({
          summary: input,
          action: "Improve Text",
          provider: agent || "",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.suggestion) {
        const fallbackMsg =
          res.status === 401
            ? "Please sign in again to improve your text."
            : res.status === 429
              ? "AI rate limit reached. Please wait a moment and retry."
              : res.status === 413
                ? "Your text is too large for a single request. Try trimming it slightly."
                : res.status >= 500
                  ? "The AI writing service is temporarily unavailable. Please retry."
                  : "Unable to improve text right now. Please retry.";
        throw new Error(json?.error || fallbackMsg);
      }
      setImproveReview({
        original: input,
        suggestion: json.suggestion,
        provider: json.provider || "",
        fallbackUsed: Boolean(json.fallbackUsed),
        fallbackReason: json.fallbackReason || "",
      });
    } catch (err) {
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      setImproveError(
        isTimeout
          ? "AI improvement timed out. Please retry with Auto AI or a faster provider."
          : err?.message || "Unable to improve text right now. Your original draft is unchanged."
      );
    } finally {
      setImproving(false);
    }
  }, [input, overLimit, improving, loading, agent]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const uid = getCurrentMember()?.id || "guest";
    try {
      const savedAgent = window.localStorage.getItem(`careersphere-ai-provider-${uid}`);
      if (savedAgent !== null) queueMicrotask(() => setAgent(savedAgent));
      const draftKey = `careersphere-composer-draft-${uid}`;
      const savedDraft = window.sessionStorage.getItem(draftKey);
      if (savedDraft) {
        window.sessionStorage.removeItem(draftKey);
        queueMicrotask(() => setInput((cur) => cur || savedDraft));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("mode") === "upload") {
      queueMicrotask(() => setEntryMode("upload"));
    }
    if (!reviewing) {
      queueMicrotask(() =>
        loadApproved().catch(handleProfileLoadFailure)
      );
    }
    const onReady = () => {
      if (!reviewing && Date.now() - lastProfileLoadRef.current > 2000) {
        loadApproved().catch(handleProfileLoadFailure);
      }
    };
    window.addEventListener("careersphere-user-data-ready", onReady);
    memberRequest("/api/ai/providers")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!Array.isArray(data?.providers)) return;
        const eligible = data.providers
          .filter((p) => p?.configured)
          .map((p) => ({
            id: p.id,
            label: p.id === data.defaultProvider ? `${p.name} (Default)` : p.name,
            status: "connected",
            badge:
              p.id === "ollama"
                ? "Local"
                : p.id === "rules"
                  ? "Offline"
                  : /free/i.test(p.freeTierLabel || "")
                    ? "Free"
                    : "",
            disabled: false,
          }));
        if (eligible.length > 0) {
          setAvailableAgents([
            { id: "", label: "Auto AI (Recommended)", status: "connected", badge: "Auto", disabled: false },
            ...eligible,
            { id: "apyhub", label: "ApyHub Paraphrase", status: "connected", badge: "Optional", disabled: false },
          ]);
        }
      })
      .catch(() => {});
    return () => {
      window.removeEventListener("careersphere-user-data-ready", onReady);
    };
  }, [reviewing, loadApproved, handleProfileLoadFailure]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      queueMicrotask(() =>
        setSpeechSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))
      );
    }
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 72), 220)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      intentionalStopRef.current = true;
      if (recognitionRef.current) {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  function applyDiffResult(rawProposals, profile, hadExplicitInput = true) {
    const candidates = filterAndClassifyProposals(rawProposals.map(normalizeProposal), profile);
    const classified = candidates.flatMap((item) => {
      if (item.action === "DELETE" || item.action === "REORDER") return [item];
      const preview = createProfileProposals([item], "AI_TEXT", true).added?.[0];
      if (!preview) return [];
      return [
        {
          ...item,
          path: preview.path,
          fieldKey: preview.fieldKey,
          section: preview.section,
          recordId: preview.recordId,
          action: preview.action,
          oldValue: preview.oldValue,
          question: preview.question,
        },
      ];
    });
    if (classified.length > 0) {
      const session = crypto.randomUUID();
      const batch = classified.map((p, idx) => ({ ...p, _uid: session + "-" + idx, selected: true }));
      setProposals(embedded || reviewing ? batch : batch.map(buildInitialItem));
      if (!reviewing && !embedded) {
        setModalError("");
        setModalOpen(true);
      }
      return true;
    }

    if (rawProposals.length > 0 && hadExplicitInput) {
      setSavedNotice("Your Master Profile is already up to date. No new information was found.");
      return false;
    }

    const existingSkills = new Set(
      [...(profile?.technicalSkills || []), ...(profile?.softSkills || [])]
        .map(canonicalSkill)
        .filter(Boolean)
    );
    const mentionedTokens = String(hadExplicitInput === true ? "" : hadExplicitInput || "")
      .split(/[\s,.;:!?]+/)
      .map(canonicalSkill)
      .filter(Boolean);
    if (mentionedTokens.length > 0 && mentionedTokens.some((t) => existingSkills.has(t))) {
      setSavedNotice("Your Master Profile is already up to date. No new information was found.");
      return false;
    }

    setSavedNotice("Your Master Profile is already up to date. No new information was found.");
    return false;
  }

  async function extractSingleFile(file) {
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (ext === ".txt") {
      const textContent = (await file.text()).trim();
      if (!textContent) {
        throw new Error("The selected text file is empty.");
      }
      if (wordCount(textContent) > MAX_WORDS) {
        throw new Error("The attached text file exceeds the 5,000-word limit.");
      }
      const extraction = await extractProfileFromText(textContent, { provider: agent });
      return {
        proposals: Array.isArray(extraction?.proposals) ? extraction.proposals : [],
        explicitText: textContent,
      };
    }

    const extraction = await extractProfileFromDocument(file, { provider: agent });
    return {
      proposals: Array.isArray(extraction?.proposals) ? extraction.proposals : [],
      explicitText: true,
    };
  }

  async function submitText(event) {
    event?.preventDefault();
    if (improving) return;
    if (pendingReview) return setModalOpen(true);
    const text = input.trim();
    const files = attachedFiles;
    if ((!text && files.length === 0) || loading || overLimit) return;

    if (listening && recognitionRef.current) {
      intentionalStopRef.current = true;
      recognitionRef.current.stop();
      setListening(false);
    }

    setError("");
    setSavedNotice("");
    setJobMatches(null);
    setLoading(true);
    setProcessingPhase("Reading your information...");

    try {
      const profile = await loadApproved();

      if (text && files.length === 0) {
        const jobIntent = parseJobSearchIntent(text);
        if (jobIntent) {
          setInput("");
          const params = new URLSearchParams();
          if (jobIntent.q) params.set("q", jobIntent.q);
          if (jobIntent.location) params.set("location", jobIntent.location);
          params.set("limit", "4");
          const res = await fetch(`/api/job-board?${params.toString()}`, { cache: "no-store" });
          const payload = await res.json().catch(() => ({}));
          const jobs = Array.isArray(payload?.jobs) ? payload.jobs.slice(0, 4) : [];
          setJobMatches({
            label: jobs.length
              ? `Matching jobs${jobIntent.location ? ` in ${jobIntent.location}` : ""}:`
              : `No live jobs matched "${jobIntent.q}"${jobIntent.location ? ` in ${jobIntent.location}` : ""}.`,
            jobs,
          });
          return;
        }

        const order = skillOrderRequest(text, profile);
        if (order) {
          applyDiffResult([order], profile);
          return;
        }

        const removals = detectRemovalProposals(text, profile);
        if (removals.length > 0) {
          applyDiffResult(removals, profile, true);
          return;
        }
      }

      const collectedProposals = [];
      let explicitHint = text || true;

      for (const file of files) {
        setProcessingPhase(`Extracting career details from ${file.name}...`);
        const fileResult = await extractSingleFile(file);
        collectedProposals.push(...fileResult.proposals);
        if (!text && fileResult.explicitText) explicitHint = fileResult.explicitText;
      }

      if (text) {
        setProcessingPhase("Extracting career details...");
        const textExtraction = await extractProfileFromText(text, { provider: agent });
        if (Array.isArray(textExtraction?.proposals)) {
          collectedProposals.push(...textExtraction.proposals);
        }
      }

      setProcessingPhase("Checking existing profile information...");
      const openedModal = applyDiffResult(collectedProposals, profile, explicitHint);
      if (openedModal) {
        setProcessingPhase("Preparing your review...");
      } else {
        setInput("");
        setAttachedFiles([]);
      }
    } catch (err) {
      setError(err?.message || "Unable to analyze your input right now.");
    } finally {
      setLoading(false);
      setProcessingPhase("");
    }
  }

  function handleAttachFileChange(event, expectedTypes) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length || loading) return;

    const validFiles = [];
    for (const file of selected) {
      const dotIdx = file.name.lastIndexOf(".");
      const ext = dotIdx !== -1 ? file.name.slice(dotIdx).toLowerCase() : "";
      if (!expectedTypes.includes(ext)) {
        setError(`Unsupported file type "${file.name}". Please choose ${expectedTypes.join(", ").toUpperCase()}.`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`"${file.name}" exceeds 10 MB. Please choose a smaller file.`);
        return;
      }
      validFiles.push(file);
    }

    setError("");
    setAttachedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const next = [...prev];
      for (const file of validFiles) {
        const key = `${file.name}:${file.size}`;
        if (!existingNames.has(key)) {
          next.push(file);
          existingNames.add(key);
        }
      }
      return next;
    });
  }

  function handleToggleSpeech() {
    if (loading) return;

    if (listening) {
      intentionalStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        recognitionRef.current = null;
      }
      setListening(false);
      return;
    }

    if (typeof window === "undefined" || !window.isSecureContext) {
      setMicAlert({
        title: "Live speech recognition requires a secure context (HTTPS or localhost).",
        detail: "Open CareerSphere over localhost or HTTPS to use voice dictation.",
      });
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!speechSupported || !SpeechRecognition) {
      setMicAlert({
        title: "Live speech recognition is not supported in this browser.",
        detail: "Please use Google Chrome, Microsoft Edge, or Safari, or type/paste your information.",
      });
      return;
    }

    setError("");
    setMicAlert(null);

    if (recognitionRef.current) {
      intentionalStopRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    intentionalStopRef.current = false;
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    speechBaseRef.current = input.trim();
    speechFinalRef.current = "";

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

      const combined = [speechBaseRef.current, speechFinalRef.current, interim]
        .filter(Boolean)
        .join(" ")
        .trim();
      setInput(combined);
    };

    recognition.onerror = (event) => {
      const code = event?.error || "unknown";
      if (code === "aborted" && intentionalStopRef.current) {
        return;
      }
      if (process.env.NODE_ENV !== "production") {
        console.warn("SpeechRecognition error:", code);
      }
      if (code === "not-allowed") {
        setMicAlert({
          title: `Microphone or speech recognition access was denied (${code}).`,
          detail: "Check browser site permissions and macOS → System Settings → Privacy & Security → Microphone → Google Chrome.",
        });
      } else if (code === "service-not-allowed") {
        setMicAlert({
          title: `The browser's speech recognition service is unavailable or restricted (${code}).`,
          detail: "Verify Chrome speech recognition is allowed and not blocked by system or browser policy.",
        });
      } else if (code === "audio-capture") {
        setMicAlert({
          title: `No accessible microphone was detected (${code}).`,
          detail: "Check that the correct microphone is connected and selected in Chrome and macOS Sound settings.",
        });
      } else if (code === "network") {
        setMicAlert({
          title: `Speech recognition encountered a network or service connection problem (${code}).`,
          detail: "Check your internet connection and click Retry.",
        });
      } else if (code === "no-speech") {
        setMicAlert({
          title: `No speech was detected (${code}). Please try again.`,
          detail: "Speak clearly into your microphone and click Retry.",
        });
      } else if (code !== "aborted") {
        setMicAlert({
          title: `Speech recognition stopped (${code}).`,
          detail: "Please click Retry to start dictation again.",
        });
      }
      recognitionRef.current = null;
      setListening(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch (err) {
      recognitionRef.current = null;
      setListening(false);
      setMicAlert({
        title: `Could not start live speech recognition (${err?.name || "error"}).`,
        detail: "Please click Retry or refresh the page.",
      });
    }
  }

  function handleStartEdit(idx, proposal) {
    setEditingIdx(idx);
    setEditValue(proposal.proposedValue ?? "");
  }

  function handleSaveEdit(idx) {
    const item = proposals[idx];
    const updated = {
      ...item,
      proposedValue: editValue,
      action: item.action === "NEEDS_CLARIFICATION" ? (item.recordId ? "UPDATE" : "ADD") : item.action,
    };
    const issue = issueFor(updated);
    if (issue) return setError(issue);
    setError("");
    setProposals((prev) => prev.map((p, i) => (i === idx ? updated : p)));
    setEditingIdx(-1);
    setEditValue("");
  }

  async function saveApprovedList(list, reportFailure, skipMismatchCheck = false) {
    const validItems = list.filter((item) => !issueFor(item));
    if (!validItems.length) {
      setModalError("Select at least one valid item to save.");
      return false;
    }
    saving.current = true;
    setLoading(true);
    setSavedNotice("");
    setError("");
    setModalError("");
    try {
      const regular = [];
      let currentProfile = await loadApproved();

      if (!skipMismatchCheck) {
        const { conflicts } = detectDataMismatches(validItems, currentProfile);
        if (conflicts.length > 0) {
          setMismatchState({ conflicts, pendingList: validItems });
          return "mismatch";
        }
      }
      const before = embedded ? structuredClone(currentProfile) : null;
      let directChanges = 0;

      for (const item of validItems) {
        if (item.action === "REORDER") {
          const records = currentProfile[item.path];
          const ordered = orderedSkills(records, item.proposedValue);
          if (!ordered || records.some((record, i) => canonicalSkill(record) !== canonicalSkill(item.oldValue[i]))) {
            throw new Error("Your skills changed. Please review the latest order and try again.");
          }
          currentProfile[item.path] = ordered;
          directChanges += 1;
        } else if (item.action === "DELETE" && !item.recordId && (item.path === "technicalSkills" || item.path === "softSkills")) {
          const target = String(item.oldValue || item.proposedValue || "").trim().toLowerCase();
          if (Array.isArray(currentProfile[item.path])) {
            currentProfile[item.path] = currentProfile[item.path].filter((entry) => {
              const name = (typeof entry === "string" ? entry : entry?.skillName || entry?.name || "").trim().toLowerCase();
              return name !== target;
            });
            directChanges += 1;
          }
        } else {
          regular.push(item);
        }
      }

      if (regular.length) {
        const changes = createProfileProposals(regular, "AI_TEXT", true, currentProfile);
        // An earlier write may have reached the server even if its response was lost.
        if (changes.success) currentProfile = prepareApprovedProfile(currentProfile, regular);
        else if (!changes.unchanged) throw new Error(changes.message);
        else if (!directChanges) {
          onProfileUpdated?.(before, currentProfile);
          return true;
        }
      }
      if (!regular.length && !directChanges) throw new Error("Clarify these suggestions before approving.");
      await commitApprovedProfile(currentProfile);
      onProfileUpdated?.(before, currentProfile);
      return true;
    } catch (err) {
      const msg = err?.message || "Unable to save approved profile updates.";
      if (reportFailure) reportFailure(msg);
      else setError(msg);
      return false;
    } finally {
      saving.current = false;
      setLoading(false);
    }
  }

  async function approveSession(batch, onProgress) {
    if (saving.current || loading) return false;
    const keys = new Set(batch.map(item => item._uiKey));
    const eligible = proposals.filter(item => keys.has(item._uiKey) && !item.saved && item.selected && !issueFor(item));
    if (!eligible.length) return false;

    saving.current = true;
    setLoading(true);
    setSavedNotice("");
    setError("");
    setModalError("");

    const total = eligible.length;
    const succeededKeys = new Set();
    const failedMap = new Map();

    try {
      let currentProfile = await loadApproved();
      const before = embedded ? structuredClone(currentProfile) : null;
      const { conflicts } = detectDataMismatches(eligible, currentProfile);
      const criticalConflictUids = new Set(
        conflicts.filter(c => c.severity === "critical").map(c => c.uid)
      );
      if (criticalConflictUids.size > 0 && eligible.length === 1) {
        setMismatchState({ conflicts, pendingList: eligible });
        return false;
      }

      let workingProfile = structuredClone(currentProfile);
      let appliedCount = 0;

      for (let i = 0; i < eligible.length; i += 1) {
        const item = eligible[i];
        onProgress?.(i + 1, total);
        if (criticalConflictUids.has(item._uid)) {
          failedMap.set(item._uiKey, "Identity conflict — review before approving.");
          continue;
        }
        try {
          if (item.action === "REORDER") {
            const records = workingProfile[item.path];
            const ordered = orderedSkills(records, item.proposedValue);
            if (!ordered || records.some((record, idx) => canonicalSkill(record) !== canonicalSkill(item.oldValue[idx]))) {
              failedMap.set(item._uiKey, "Skills changed. Review latest order and retry.");
              continue;
            }
            workingProfile[item.path] = ordered;
            succeededKeys.add(item._uiKey);
            appliedCount += 1;
          } else if (item.action === "DELETE" && !item.recordId && (item.path === "technicalSkills" || item.path === "softSkills")) {
            const target = String(item.oldValue || item.proposedValue || "").trim().toLowerCase();
            if (Array.isArray(workingProfile[item.path])) {
              workingProfile[item.path] = workingProfile[item.path].filter((entry) => {
                const name = (typeof entry === "string" ? entry : entry?.skillName || entry?.name || "").trim().toLowerCase();
                return name !== target;
              });
            }
            succeededKeys.add(item._uiKey);
            appliedCount += 1;
          } else {
            const single = createProfileProposals([item], "AI_TEXT", true, workingProfile);
            if (single.success) {
              workingProfile = prepareApprovedProfile(workingProfile, [item]);
              succeededKeys.add(item._uiKey);
              appliedCount += 1;
            } else if (single.unchanged) {
              succeededKeys.add(item._uiKey);
            } else {
              failedMap.set(item._uiKey, single.message || "Could not apply this change.");
            }
          }
        } catch (itemErr) {
          failedMap.set(item._uiKey, itemErr?.message || "Could not apply this change.");
        }
      }

      if (appliedCount > 0) {
        await commitApprovedProfile(workingProfile);
        onProfileUpdated?.(before, workingProfile);
      }

      setProposals(previous => previous.map(item => {
        if (item.saved) return item;
        if (succeededKeys.has(item._uiKey)) {
          return { ...item, saved: true, selected: false, saveError: "" };
        }
        if (failedMap.has(item._uiKey)) {
          return { ...item, saveError: failedMap.get(item._uiKey) };
        }
        return item;
      }));

      if (succeededKeys.size > 0 && failedMap.size === 0) {
        setSavedNotice("Your Master Profile has been updated successfully.");
        return true;
      }
      if (succeededKeys.size > 0 && failedMap.size > 0) {
        setModalError(`Saved ${succeededKeys.size} items; ${failedMap.size} need review or retry.`);
        return true;
      }
      if (failedMap.size > 0) {
        setModalError(`Could not save ${failedMap.size} items. Review errors or click Retry All Failed.`);
      }
      return false;
    } catch (err) {
      const msg = err?.message || "Unable to save approved profile updates.";
      setModalError(msg);
      const attempted = new Set(eligible.map(item => item._uiKey));
      setProposals(previous => previous.map(item => {
        if (item.saved || !attempted.has(item._uiKey)) return item;
        return { ...item, saveError: msg };
      }));
      return false;
    } finally {
      saving.current = false;
      setLoading(false);
    }
  }

  async function applyProposals(list) {
    if (loading || saving.current) return;
    if (editingIdx !== -1) return setError("Finish editing before approving.");
    const ok = await saveApprovedList(list);
    if (!ok || ok === "mismatch") return;
    const appliedIds = new Set(list.map((i) => i._uid));
    const remaining = proposals.filter((p) => !appliedIds.has(p._uid));
    setProposals(remaining);
    if (remaining.length === 0) {
      setInput("");
      setAttachedFiles([]);
      setError("");
      setSavedNotice("Your Master Profile has been updated successfully.");
      setEditingIdx(-1);
      setEditValue("");
    }
  }

  function handleRejectOne(uid) {
    setEditingIdx(-1);
    setProposals((prev) => prev.filter((p) => p._uid !== uid));
  }

  function handleRejectAll() {
    setProposals([]);
    setModalOpen(false);
    setModalError("");
    setEditingIdx(-1);
  }

  function handleModalCancel() {
    setModalOpen(false);
    setModalError("");
    setError("");
  }

  const isReviewMode = reviewing || (embedded && proposals.length > 0);

  return (
    <section
      id="ai-composer-section"
      data-tour="ai-composer"
      ref={sectionRef}
      className={`${isReviewMode ? s.box : s.composerCard} ${s.assistant} ${!isReviewMode ? s.assistantBare : ""}`}
      aria-label="AI Career Assistant"
    >
      {isReviewMode ? (
        <header className={s.reviewHeader}>
          <h1>Please review the extracted information, fill in missing details or make corrections before continuing.</h1>
          <button
            type="button"
            className={s.primary}
            disabled={!valid.length || loading || editingIdx !== -1}
            onClick={() => applyProposals(valid)}
          >
            {loading ? "Saving…" : "Approve All"}
          </button>
        </header>
      ) : (
        <div className={s.composerTitleRow}>
          <span className={s.composerIconBadge} aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <div>
            <h2 className={s.composerHeading}>Update your information</h2>
            <p className={s.composerSub}>
              Tell us about your experience, education, skills, or achievements. We&apos;ll organize your information for you to review and approve.
            </p>
          </div>
        </div>
      )}

      {isReviewMode && proposals.length > 0 && (
        <div
          inert={loading}
          aria-label="Review extracted information"
          style={{
            display: "grid",
            gap: 10,
            padding: 12,
            borderRadius: 10,
            border: "1px solid var(--accent-primary)",
            background: "color-mix(in srgb, var(--accent-primary) 6%, var(--bg-surface))",
          }}
        >
          <strong style={{ fontSize: 14 }}>Proposed Master Profile Changes ({proposals.length})</strong>
          {valid.length < proposals.length && (
            <p>Items needing clarification will stay here until corrected or rejected.</p>
          )}
          {proposals.map((item, idx) => (
            <ProposalCard
              key={item._uid}
              item={item}
              editing={editingIdx === idx}
              value={editValue}
              setValue={setEditValue}
              edit={() => handleStartEdit(idx, item)}
              save={() => handleSaveEdit(idx)}
              cancel={() => setEditingIdx(-1)}
              approve={() => applyProposals([item])}
              reject={() => handleRejectOne(item._uid)}
            />
          ))}
          <div className={s.row}>
            <button type="button" onClick={handleRejectAll}>
              <X size={15} /> Reject All
            </button>
          </div>
        </div>
      )}

      {jobMatches && (
        <div className={`auth-message is-success ${s.micAlert}`} role="status">
          <div className={s.micAlertBody}>
            <strong>{jobMatches.label}</strong>
            {jobMatches.jobs.length > 0 && (
              <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                {jobMatches.jobs.map((job) => (
                  <Link
                    key={job.id}
                    href={`/candidate/jobs/${encodeURIComponent(job.id)}`}
                    className={s.entryPill}
                  >
                    <BriefcaseBusiness size={14} />
                    <span>{job.title} · {job.company}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            data-composer-btn="true"
            className={s.entryPill}
            onClick={() => setJobMatches(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {overLimit && (
        <div className="auth-message is-error" role="alert">
          Your input exceeds the 5,000-word limit. Please shorten your text before continuing.
        </div>
      )}

      {micAlert && (
        <div className={`auth-message is-error ${s.micAlert}`} role="alert">
          <div className={s.micAlertBody}>
            <strong>{micAlert.title}</strong>
            {micAlert.detail && <small>{micAlert.detail}</small>}
          </div>
          <div className={s.micAlertActions}>
            <button type="button" data-composer-btn="true" className={s.entryPill} onClick={handleToggleSpeech}>
              Retry
            </button>
            <button type="button" data-composer-btn="true" className={s.entryPill} onClick={() => setMicAlert(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}

      {profileError && (
        <div className="auth-message is-error" role="alert" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <span>{profileError.message}</span>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              data-composer-btn="true"
              className={s.entryPill}
              onClick={() => loadApproved().catch(handleProfileLoadFailure)}
            >
              Retry
            </button>
            {profileError.isAuthError && (
              <button
                type="button"
                data-composer-btn="true"
                className={s.entryPill}
                onClick={handleSignInAgain}
              >
                Sign In Again
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="auth-message is-error" role="alert">
          {error}
        </div>
      )}

      {!modalOpen && !embedded && !reviewing && proposals.some(item => item._uiKey) && (
        <button type="button" className={s.line} onClick={() => setModalOpen(true)}>
          {pendingReview ? "Resume review" : "View approval summary"}
        </button>
      )}
      {savedNotice && !modalOpen && (
        <div
          className="auth-message is-success"
          role="status"
          style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}
        >
          <span>{savedNotice}</span>
          {!embedded && !proposals.some(item => item._uiKey) && (
            <span style={{ display: "flex", gap: 10 }}>
              <Link href="/candidate/resume">Open Resume Builder →</Link>
            </span>
          )}
        </div>
      )}

      {!isReviewMode && (
        <form onSubmit={submitText} className={s.composerForm}>
          <input
            ref={attachInputRef}
            type="file"
            multiple
            accept=".txt,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            style={{ display: "none" }}
            onChange={(e) => handleAttachFileChange(e, [".txt", ".pdf", ".docx"])}
          />
          <input
            ref={pdfInputRef}
            type="file"
            multiple
            accept=".pdf,.docx"
            style={{ display: "none" }}
            onChange={(e) => handleAttachFileChange(e, [".pdf", ".docx"])}
          />
          <div className={`${s.composer} ${s.composerSurface}`}>
            {attachedFiles.length > 0 && (
              <div className={s.attachedCards}>
                {attachedFiles.map((file) => {
                  const ext = (file.name.split(".").pop() || "FILE").toUpperCase();
                  const key = `${file.name}:${file.size}`;
                  return (
                    <div key={key} className={s.attachedCard} title={file.name}>
                      <button
                        type="button"
                        data-composer-btn="true"
                        className={s.attachedCardRemove}
                        aria-label={`Remove ${file.name}`}
                        onClick={() =>
                          setAttachedFiles((prev) =>
                            prev.filter((f) => `${f.name}:${f.size}` !== key)
                          )
                        }
                        disabled={loading}
                      >
                        <X size={12} strokeWidth={2.5} />
                      </button>
                      <div className={s.attachedCardPreview}>
                        <FileText size={20} strokeWidth={1.8} aria-hidden="true" />
                        <span className={s.attachedCardType}>{ext}</span>
                      </div>
                      <span className={s.attachedCardName}>{file.name}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={4}
              readOnly={loading || improving}
              className={s.composerInputArea}
              aria-label="Career information"
              placeholder={PLACEHOLDER}
              value={input}
              onChange={(e) => {
                const next = e.target.value;
                setImproveReview(null);
                setImproveError("");
                setInput(next);
                if (listening) {
                  speechBaseRef.current = next.trim();
                  speechFinalRef.current = "";
                }
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  submitText();
                }
              }}
              disabled={loading}
            />

            <div className={s.composerToolbar}>
              <div className={s.composerToolbarLeft}>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.attachPillBtn}
                  title="Attach .txt, .pdf, or .docx"
                  onClick={() => attachInputRef.current?.click()}
                  disabled={loading}
                >
                  <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Attach File</span>
                </button>

                <AIProviderPicker
                  options={availableAgents}
                  value={agent}
                  onChange={(nextId) => {
                    setAgent(nextId);
                    try {
                      const uid = getCurrentMember()?.id || "guest";
                      window.localStorage.setItem(`careersphere-ai-provider-${uid}`, nextId);
                    } catch {
                      // ignore storage errors
                    }
                  }}
                  disabled={loading || improving}
                  ariaLabel="AI Agent"
                  headerLabel="AI Provider"
                  placeholder="Auto AI (Recommended)"
                />
              </div>

              <div className={s.composerActions}>
                {listening && (
                  <span className={s.listeningIndicator} aria-live="polite">
                    <span className={s.listeningDot} aria-hidden="true" />
                    Listening...
                  </span>
                )}
                <button
                  type="button"
                  data-composer-btn="true"
                  className={`${s.iconBtn} ${listening ? s.micBtnListening : ""}`}
                  data-active={listening ? "true" : undefined}
                  title={listening ? "Stop recording" : "Voice Input"}
                  aria-label={listening ? "Stop recording" : "Voice Input"}
                  onClick={handleToggleSpeech}
                  disabled={loading}
                >
                  {listening ? <MicOff size={18} strokeWidth={2} /> : <Mic size={18} strokeWidth={2} />}
                </button>

                <button
                  type="submit"
                  data-composer-btn="true"
                  className={s.extractBtn}
                  title="Extract &amp; Review"
                  aria-label="Extract &amp; Review"
                  disabled={loading || overLimit || (!input.trim() && attachedFiles.length === 0)}
                >
                  {loading ? (
                    <LoaderCircle size={20} strokeWidth={2.4} className={s.spin} />
                  ) : (
                    <ArrowUp size={22} strokeWidth={2.5} />
                  )}
                </button>
              </div>
            </div>
          </div>

          {loading && processingPhase && (
            <div className={s.processingBar} role="status" aria-live="polite">
              <LoaderCircle size={15} className={s.spin} aria-hidden="true" />
              <span>{processingPhase}</span>
            </div>
          )}

          <div className={s.composerFooterBar}>
            <div className={s.composerFooterLinks}>
              <button
                type="button"
                data-composer-btn="true"
                className={`${s.entryPill} ${entryMode === "upload" ? s.entryTabActive : ""}`}
                aria-pressed={entryMode === "upload"}
                onClick={() => {
                  setEntryMode("upload");
                  pdfInputRef.current?.click();
                }}
                disabled={loading}
              >
                <Upload size={14} strokeWidth={2} /> Upload Resume
              </button>
              <Link href="/candidate/profile?mode=manual" className={s.entryPill}>
                <PenLine size={14} strokeWidth={2} /> Enter Manually
              </Link>
            </div>

            <div className={s.composerRightGroup}>
              {improveUndo !== null && (
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.entryPill}
                  onClick={() => {
                    setInput(improveUndo);
                    setImproveUndo(null);
                  }}
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                data-composer-btn="true"
                className={s.improveTextBtn}
                onClick={handleImproveText}
                disabled={improving || loading || overLimit || !input.trim()}
                title={
                  overLimit
                    ? `Trim ${(words - MAX_WORDS).toLocaleString()} words to improve`
                    : !input.trim()
                      ? "Enter or paste text to improve"
                      : "Polish grammar, clarity, and phrasing without changing facts"
                }
              >
                {improving ? (
                  <LoaderCircle size={14} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                )}
                <span>{improving ? "Professionally rewriting your text…" : "Improve Text"}</span>
              </button>
              <span
                className={s.wordCounter}
                data-active={words > 0 ? "true" : undefined}
                data-tone={wordTone}
                aria-live="polite"
              >
                {words.toLocaleString()} / 5,000 words
              </span>
            </div>
          </div>

          {improveError && (
            <div className="auth-message is-error" role="alert" style={{ marginTop: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span>{improveError}</span>
              <button type="button" data-composer-btn="true" className={s.entryPill} onClick={handleImproveText} disabled={improving}>
                Retry
              </button>
            </div>
          )}

          {improveReview && improveReview.original === input && (
            <div className={s.improveReviewCard} role="region" aria-label="Review improved text">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ fontSize: 13.5, display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={14} aria-hidden="true" /> Review Improved Text
                </strong>
                {improveReview.provider && (
                  <small style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                    Provider: {improveReview.provider}
                    {improveReview.fallbackUsed
                      ? improveReview.fallbackReason
                        ? ` (fallback: ${improveReview.fallbackReason})`
                        : " (fallback)"
                      : ""}
                  </small>
                )}
              </div>
              <small style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
                Submitted text is processed by an external AI provider. Avoid sharing sensitive personal IDs.
              </small>
              <div className={s.improveCompareGrid}>
                <div className={s.improveCompareBox}>
                  <strong style={{ display: "block", fontSize: 11, textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: 4 }}>
                    Original ({wordCount(improveReview.original).toLocaleString()} words)
                  </strong>
                  {improveReview.original}
                </div>
                <div className={`${s.improveCompareBox} ${s.improveCompareBoxAfter}`}>
                  <strong style={{ display: "block", fontSize: 11, textTransform: "uppercase", color: "var(--accent-primary)", marginBottom: 4 }}>
                    Improved ({wordCount(improveReview.suggestion).toLocaleString()} words)
                  </strong>
                  {improveReview.suggestion}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.entryPill}
                  style={{ background: "var(--accent-primary)", color: "#ffffff", borderColor: "var(--accent-primary)" }}
                  onClick={() => {
                    setImproveUndo(input);
                    setInput(improveReview.suggestion);
                    setImproveReview(null);
                  }}
                >
                  Apply Improved Text
                </button>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.entryPill}
                  onClick={() => setImproveReview(null)}
                >
                  Keep Original
                </button>
                <button
                  type="button"
                  data-composer-btn="true"
                  className={s.entryPill}
                  onClick={handleImproveText}
                  disabled={improving}
                >
                  Regenerate
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {modalOpen && !reviewing && !embedded && (
        <DataApprovalModal
          proposals={proposals}
          saving={loading}
          error={modalError}
          setItems={setProposals}
          onApprove={approveSession}
          loadApproved={loadStored}
          onCancel={handleModalCancel}
        />
      )}

      <DataMismatchModal
        key={mismatchState?.conflicts?.map((c) => c.id).join(",") || "closed"}
        open={Boolean(mismatchState?.conflicts?.length)}
        conflicts={mismatchState?.conflicts || []}
        onCancel={() => setMismatchState(null)}
        onConfirm={async (resolutions) => {
          const state = mismatchState;
          setMismatchState(null);
          if (!state) return;
          const byUid = new Map(state.conflicts.map((c) => [c.uid, resolutions[c.id]]));
          const resolvedList = state.pendingList.flatMap((item) => {
            const res = byUid.get(item._uid);
            if (!res) return [item];
            if (res.action === "keep_current" || res.action === "exclude") return [];
            if (res.action === "edit") return [{ ...item, proposedValue: res.editedValue }];
            return [item];
          });
          if (!resolvedList.length) {
            setSavedNotice("Kept your existing approved Master Profile values.");
            return;
          }
          const ok = await saveApprovedList(resolvedList, undefined, true);
          if (ok) {
            setProposals([]);
            setModalOpen(false);
            setInput("");
            setAttachedFiles([]);
            setSavedNotice("Your Master Profile has been updated successfully.");
          }
        }}
      />
    </section>
  );
}
