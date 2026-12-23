"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  BriefcaseBusiness,
  ChevronDown,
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
import s from "./Focus.module.css";

const MAX_WORDS = 5000;
const PLACEHOLDER =
  "Tell us about yourself, paste your background, or describe your experience, education, skills, and projects...";

const AI_AGENTS = [
  { id: "gemini", label: "Gemini" },
  { id: "groq", label: "Groq / Llama" },
  { id: "openai", label: "OpenAI / GPT" },
  { id: "rules", label: "Local Smart Parser" },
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

function createMsg(role, text, jobs = null) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text, jobs };
}

function summarizeMissing(profile) {
  const details = getProfileCompletionDetails(profile);
  const info = profile.personalInfo || {};
  const questions = [];
  if (!info.fullName) questions.push("What name should appear on your documents?");
  if (!info.email) questions.push("Which email should employers use?");
  if (!info.mobile) questions.push("Which phone number should employers use?");
  if (!info.city && !info.location) questions.push("Where are you based?");
  const prompts = {
    "professional-headline": "Which role are you targeting?",
    "professional-summary": "What would you like employers to know about your background?",
    "work-experience": "Would you like to add a role and employer?",
    education: "Which qualification and institution would you like to list?",
    "technical-skills": "Are there other skills you want to include?",
    projects: "Is there a project you would like to highlight?",
  };
  for (const { id } of details.incompleteSections) if (prompts[id]) questions.push(prompts[id]);
  return questions.length
    ? questions.slice(0, 3).join(" ") + " Skip anything that doesn’t apply."
    : "Your core profile is up to date.";
}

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

export default function DashboardChat({ onProfileUpdated, returning, reviewing = false, embedded = false }) {
  const router = useRouter();
  const [proposals, setProposals, messages, setMessages] = useContext(ReviewContext);
  const [canCheck, setCanCheck] = useState(false);
  const saving = useRef(false);
  const valid = proposals.filter((item) => !issueFor(item));

  const [input, setInput] = useState("");
  const [agent, setAgent] = useState("gemini");
  const [entryMode, setEntryMode] = useState("text");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editValue, setEditValue] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef(null);
  const attachRef = useRef(null);
  const pdfInputRef = useRef(null);
  const txtInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const words = wordCount(input);
  const overLimit = words > MAX_WORDS;
  const wordTone = words >= MAX_WORDS ? "red" : words >= 4500 ? "amber" : "normal";

  async function loadApproved() {
    const returningMember = await latestProfileState(getCurrentMember()?.id);
    const profile = getProfileData();
    const meaningful =
      getProfileCompletionDetails(profile).percentage > 0 ||
      Object.values(profile.personalInfo || {}).some((value) => typeof value === "string" && value.trim()) ||
      Object.values(profile).some((value) => Array.isArray(value) && value.length > 0);
    setCanCheck(returningMember || meaningful);
    return profile;
  }

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("mode") === "upload") {
      queueMicrotask(() => setEntryMode("upload"));
    }
    if (!reviewing) {
      queueMicrotask(() =>
        loadApproved().catch(() => setError("Could not refresh your profile. Please reconnect."))
      );
    }
  }, [reviewing]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      queueMicrotask(() =>
        setSpeechSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))
      );
    }
  }, []);

  useEffect(() => {
    function handleOutside(event) {
      if (!attachRef.current?.contains(event.target)) {
        setAttachOpen(false);
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function applyDiffResult(rawProposals, profile, hadExplicitInput = true) {
    const candidates = filterAndClassifyProposals(rawProposals, profile);
    const classified = candidates.flatMap((item) => {
      if (item.action === "DELETE" || item.action === "REORDER") return [item];
      const preview = createProfileProposals([item], "AI_TEXT", true).added?.[0];
      if (!preview) return [];
      return [
        {
          ...item,
          path: preview.path,
          section: preview.section,
          recordId: preview.recordId,
          action: preview.action,
          oldValue: preview.oldValue,
          question: preview.question,
        },
      ];
    });
    if (classified.length > 0) {
      setProposals(classified.map((p, idx) => ({ ...p, _uid: `${Date.now()}-${idx}`, selected: true })));
      if (!embedded) router.push("/candidate/profile");
      return;
    }

    if (rawProposals.length > 0 && hadExplicitInput) {
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", "Your profile is already up to date. No changes are required."),
      ]);
      return;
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
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", "Your profile is already up to date. No changes are required."),
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      createMsg(
        "assistant",
        `${summarizeMissing(profile)} Try: "I am a Full Stack Developer at Acme with React and TypeScript" or "Find Remote React jobs".`
      ),
    ]);
  }

  async function submitText(event) {
    event?.preventDefault();
    const text = input.trim();
    if (!text || loading || overLimit) return;

    setError("");
    setSavedNotice("");
    setLoading(true);

    try {
      const profile = await loadApproved();

      const jobIntent = parseJobSearchIntent(text);
      if (jobIntent) {
        setMessages((prev) => [...prev, createMsg("user", text)]);
        setInput("");
        const params = new URLSearchParams();
        if (jobIntent.q) params.set("q", jobIntent.q);
        if (jobIntent.location) params.set("location", jobIntent.location);
        params.set("limit", "4");
        const res = await fetch(`/api/job-board?${params.toString()}`, { cache: "no-store" });
        const payload = await res.json().catch(() => ({}));
        const jobs = Array.isArray(payload?.jobs) ? payload.jobs.slice(0, 4) : [];
        setMessages((prev) => [
          ...prev,
          createMsg(
            "assistant",
            jobs.length
              ? `Here are matching jobs${jobIntent.location ? ` in ${jobIntent.location}` : ""}. Click any job to inspect match & tailor your Resume/CV:`
              : `No live jobs matched "${jobIntent.q}"${jobIntent.location ? ` in ${jobIntent.location}` : ""}. Try broader terms on Find Jobs.`,
            jobs
          ),
        ]);
        return;
      }

      if (/^(what('?s| is) missing|check( my)? profile|missing|status)\b/i.test(text) && text.length < 60) {
        setMessages((prev) => [...prev, createMsg("user", text), createMsg("assistant", summarizeMissing(profile))]);
        setInput("");
        return;
      }

      const order = skillOrderRequest(text, profile);
      if (order) {
        setMessages((prev) => [...prev, createMsg("user", text)]);
        setInput("");
        return applyDiffResult([order], profile);
      }

      const removals = detectRemovalProposals(text, profile);
      if (removals.length > 0) {
        setMessages((prev) => [...prev, createMsg("user", text)]);
        setInput("");
        applyDiffResult(removals, profile, true);
        return;
      }

      const extraction = await extractProfileFromText(text, { provider: agent });
      setMessages((prev) => [...prev, createMsg("user", text)]);
      setInput("");
      const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];
      applyDiffResult(extracted, profile, text);
    } catch (err) {
      setError(err?.message || "Unable to analyze your message right now.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(event, expectedTypes) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setAttachOpen(false);
    if (!file || loading) return;

    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!expectedTypes.includes(ext)) {
      setError(`Unsupported file type. Please choose ${expectedTypes.join(" or ").toUpperCase()}.`);
      return;
    }

    setError("");
    setSavedNotice("");
    setLoading(true);
    try {
      const profile = await loadApproved();
      if (ext === ".txt") {
        const textContent = (await file.text()).trim();
        if (!textContent) {
          throw new Error("The selected text file is empty.");
        }
        if (wordCount(textContent) > MAX_WORDS) {
          throw new Error("Your input exceeds the 5,000-word limit. Please shorten your text before continuing.");
        }
        setMessages((prev) => [...prev, createMsg("user", `Attached text file: ${file.name}`)]);
        const extraction = await extractProfileFromText(textContent, { provider: agent });
        const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];
        applyDiffResult(extracted, profile, textContent);
        return;
      }

      setMessages((prev) => [...prev, createMsg("user", `Uploaded document: ${file.name}`)]);
      const extraction = await extractProfileFromDocument(file, { provider: agent });
      const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];
      applyDiffResult(extracted, profile, true);
    } catch (err) {
      setError(err?.message || "Unable to parse this document.");
    } finally {
      setLoading(false);
    }
  }

  function handleToggleSpeech() {
    if (!speechSupported || loading) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    setError("");
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((res) => res[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone permission was denied. You can type or paste your background instead.");
      } else if (event.error !== "aborted") {
        setError("Could not capture speech right now. Please try again.");
      }
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("Could not start microphone input.");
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

  async function applyProposals(list) {
    if (loading || saving.current) return;
    if (editingIdx !== -1) return setError("Finish editing before approving.");
    list = list.filter((item) => !issueFor(item));
    if (!list.length) return setError("Clarify the suggested information first.");
    saving.current = true;
    setLoading(true);
    setSavedNotice("");
    setError("");
    try {
      const regular = [];
      let currentProfile = await loadApproved();
      const before = embedded ? structuredClone(currentProfile) : null;
      let directChanges = 0;

      for (const item of list) {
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

      if (regular.length) currentProfile = prepareApprovedProfile(currentProfile, regular);
      if (!regular.length && !directChanges) throw new Error("Clarify these suggestions before approving.");
      await commitApprovedProfile(currentProfile);

      const appliedIds = new Set(list.map((i) => i._uid));
      const remaining = proposals.filter((p) => !appliedIds.has(p._uid));
      setProposals(remaining);
      onProfileUpdated?.(before, currentProfile);
      if (remaining.length === 0) {
        setMessages([]);
        setInput("");
        setError("");
        setSavedNotice(embedded ? "Approved details saved to your Master Profile." : "");
        setEditingIdx(-1);
        setEditValue("");
        if (!reviewing && !embedded) {
          router.push("/candidate/profile");
        }
      }
    } catch (err) {
      setError(err?.message || "Unable to save approved profile updates.");
    } finally {
      saving.current = false;
      setLoading(false);
    }
  }

  function handleRejectOne(uid) {
    setEditingIdx(-1);
    setProposals((prev) => prev.filter((p) => p._uid !== uid));
  }

  function handleRejectAll() {
    setProposals([]);
    setEditingIdx(-1);
    setMessages((prev) => [
      ...prev,
      createMsg("assistant", "Discarded those suggestions. Your saved Master Profile was not changed."),
    ]);
  }

  return (
    <section className={s.box + " " + s.assistant} aria-label="AI Career Assistant">
      {reviewing || (embedded && proposals.length) ? (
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
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={18} />
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {returning ? "Update your information" : "Tell us about yourself"}
              </h2>
            </div>
            {canCheck && (
              <button
                type="button"
                className={s.line}
                style={{ padding: "6px 12px", fontSize: 13 }}
                disabled={loading}
                onClick={async () => {
                  try {
                    const profile = await loadApproved();
                    setMessages((prev) => [...prev, createMsg("assistant", summarizeMissing(profile))]);
                  } catch (err) {
                    setError(err.message);
                  }
                }}
              >
                Check Missing Info
              </button>
            )}
          </div>

          <div className={s.entryOptions} role="group" aria-label="Profile entry options">
            <button
              type="button"
              className={`${s.line} ${entryMode === "text" ? s.entryTabActive : ""}`}
              aria-pressed={entryMode === "text"}
              onClick={() => {
                setEntryMode("text");
                textareaRef.current?.focus();
              }}
              disabled={loading}
            >
              <Sparkles size={15} strokeWidth={2} /> Tell us about yourself
            </button>
            <button
              type="button"
              className={`${s.line} ${entryMode === "upload" ? s.entryTabActive : ""}`}
              aria-pressed={entryMode === "upload"}
              onClick={() => {
                setEntryMode("upload");
                pdfInputRef.current?.click();
              }}
              disabled={loading}
            >
              <Upload size={15} strokeWidth={2} /> Upload CV
            </button>
            <Link href="/candidate/profile?mode=manual" className={s.line}>
              <PenLine size={15} strokeWidth={2} /> Manually Enter Data
            </Link>
          </div>

          {(messages.length > 0 || loading) && (
            <div
              role="log"
              aria-live="polite"
              style={{
                display: "grid",
                gap: 10,
                maxHeight: 260,
                overflowY: "auto",
                padding: 12,
                borderRadius: 10,
                background: "var(--bg-app)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    justifySelf: m.role === "user" ? "end" : "start",
                    maxWidth: "88%",
                    padding: "9px 12px",
                    borderRadius: 10,
                    fontSize: 14,
                    lineHeight: 1.45,
                    background: m.role === "user" ? "var(--accent-primary)" : "var(--bg-surface)",
                    color: m.role === "user" ? "#fff" : "var(--text-primary)",
                    border: m.role === "user" ? "none" : "1px solid var(--border-subtle)",
                  }}
                >
                  {m.role === "assistant" && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600, fontSize: 12, marginRight: 6 }}>
                      <Bot size={13} /> AI
                    </span>
                  )}
                  <span>{m.text}</span>
                  {Array.isArray(m.jobs) && m.jobs.length > 0 && (
                    <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                      {m.jobs.map((job) => (
                        <Link
                          key={job.id}
                          href={`/candidate/jobs/${encodeURIComponent(job.id)}`}
                          className={s.line}
                          style={{ padding: "8px 10px", fontSize: 13 }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <BriefcaseBusiness size={14} />
                            <strong>{job.title}</strong> · {job.company} ({job.location || "Remote"})
                          </span>
                          <span>View &amp; Tailor →</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
                  <LoaderCircle size={14} className={s.spin} /> Analyzing against your Master Profile…
                </div>
              )}
            </div>
          )}
        </>
      )}

      {proposals.length > 0 && (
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
            {!reviewing && !embedded && (
              <button type="button" onClick={() => router.push("/candidate/profile")}>
                Review changes
              </button>
            )}
            <button type="button" onClick={handleRejectAll}>
              <X size={15} /> Reject All
            </button>
          </div>
        </div>
      )}

      {overLimit && (
        <div className="auth-message is-error" role="alert">
          Your input exceeds the 5,000-word limit. Please shorten your text before continuing.
        </div>
      )}

      {error && (
        <div className="auth-message is-error" role="alert">
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          className="auth-message is-success"
          role="status"
          style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}
        >
          <span>{savedNotice}</span>
          {!embedded && (
            <span style={{ display: "flex", gap: 10 }}>
              <Link href="/candidate/resume">Open Resume / CV Builder →</Link>
            </span>
          )}
        </div>
      )}

      {!reviewing && !(embedded && proposals.length) && (
        <form onSubmit={submitText}>
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,.docx"
            style={{ display: "none" }}
            onChange={(e) => handleFileUpload(e, [".pdf", ".docx"])}
          />
          <input
            ref={txtInputRef}
            type="file"
            accept=".txt,text/plain"
            style={{ display: "none" }}
            onChange={(e) => handleFileUpload(e, [".txt"])}
          />
          <div className={s.composer}>
            <textarea
              ref={textareaRef}
              rows={2}
              className={s.composerTextarea}
              aria-label="Career information"
              placeholder={PLACEHOLDER}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  submitText();
                }
              }}
              disabled={loading}
            />
            <div className={s.composerBar}>
              <div className={s.composerLeft}>
                <div className={s.attachWrap} ref={attachRef}>
                  <button
                    type="button"
                    className={s.iconBtn}
                    aria-label="Attach document or sample"
                    aria-expanded={attachOpen}
                    onClick={() => setAttachOpen((prev) => !prev)}
                    disabled={loading}
                  >
                    <Plus size={18} strokeWidth={2} />
                  </button>
                  {attachOpen && (
                    <div className={s.attachMenu} role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAttachOpen(false);
                          pdfInputRef.current?.click();
                        }}
                      >
                        <Upload size={14} /> Attach PDF
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAttachOpen(false);
                          txtInputRef.current?.click();
                        }}
                      >
                        <FileText size={14} /> Attach TXT
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAttachOpen(false);
                          setInput(SAMPLE_BACKGROUND);
                          textareaRef.current?.focus();
                        }}
                      >
                        <Sparkles size={14} /> Use sample information
                      </button>
                    </div>
                  )}
                </div>

                <label className={s.agentSelectWrap}>
                  <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
                  <select
                    aria-label="AI Agent"
                    value={agent}
                    onChange={(e) => setAgent(e.target.value)}
                    disabled={loading}
                  >
                    {AI_AGENTS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} strokeWidth={2} className={s.agentChevron} aria-hidden="true" />
                </label>
              </div>

              <div className={s.composerRight}>
                <span className={s.wordCounter} data-tone={wordTone} aria-live="polite">
                  {words.toLocaleString()} / 5,000 words
                </span>
                {speechSupported && (
                  <button
                    type="button"
                    className={s.iconBtn}
                    data-active={listening ? "true" : undefined}
                    aria-label={listening ? "Stop voice input" : "Start voice input"}
                    onClick={handleToggleSpeech}
                    disabled={loading}
                  >
                    {listening ? <MicOff size={17} strokeWidth={2} /> : <Mic size={17} strokeWidth={2} />}
                  </button>
                )}
                <button
                  type="submit"
                  className={s.extractBtn}
                  aria-label="Extract Information"
                  disabled={loading || !input.trim() || overLimit}
                >
                  <span>Extract</span>
                  {loading ? (
                    <LoaderCircle size={16} strokeWidth={2} className={s.spin} />
                  ) : (
                    <ArrowRight size={16} strokeWidth={2} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
