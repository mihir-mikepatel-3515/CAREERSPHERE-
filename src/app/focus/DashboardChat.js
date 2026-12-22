"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  BriefcaseBusiness,
  Check,
  LoaderCircle,
  Pencil,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  prepareApprovedProfile,
  getProfileCompletionDetails,
  getProfileData,
  commitApprovedProfile,
} from "@/lib/profileManager";
import { extractProfileFromDocument, extractProfileFromText } from "@/lib/profileExtraction";
import {
  canonicalSkill,
  detectRemovalProposals,
  filterAndClassifyProposals,
} from "@/lib/profileSemantic";
import { getCurrentMember } from "@/lib/memberAuth";
import s from "./Focus.module.css";

function createMsg(role, text, jobs = null) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text, jobs };
}

function summarizeMissing(profile) {
  const details = getProfileCompletionDetails(profile);
  const missing = Array.isArray(details?.incompleteSections) ? details.incompleteSections : [];
  if (!missing.length) {
    return "Your profile has the core sections needed for a Resume or CV. You can share new projects, roles, skills, or ask me to find jobs.";
  }
  return `Missing or incomplete sections: ${missing.slice(0, 5).map((m) => m.label || m.title || m).join(", ")}.`;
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

export default function DashboardChat({ onProfileUpdated, returning, reviewing = false }) {
  const router = useRouter();
  const [proposals, setProposals] = useContext(ReviewContext);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editValue, setEditValue] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const profile = getProfileData();
      const member = getCurrentMember();
      const displayName = profile?.personalInfo?.fullName || member?.name || "there";
      setMessages([
        createMsg(
          "assistant",
          `Hi ${displayName}. Share career details, upload a Resume/CV, or ask e.g. "Find React Developer jobs in Gujarat". Only approved changes are saved.`
        ),
      ]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function applyDiffResult(rawProposals, profile, hadExplicitInput = true) {
    const classified = filterAndClassifyProposals(rawProposals, profile);
    if (classified.length > 0) {
      setProposals(classified.map((p, idx) => ({ ...p, _uid: `${Date.now()}-${idx}`, selected: true })));
      router.push("/candidate/profile");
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

  async function handleSend(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setError("");
    setSavedNotice("");
    setMessages((prev) => [...prev, createMsg("user", text)]);
    setInput("");
    setLoading(true);

    try {
      const profile = getProfileData();

      // 1. Job search intent inside AI chat
      const jobIntent = parseJobSearchIntent(text);
      if (jobIntent) {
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
              ? `Found ${jobs.length} live job(s)${jobIntent.location ? ` in ${jobIntent.location}` : ""}. Click any job to inspect match & tailor your Resume/CV:`
              : `No live jobs matched "${jobIntent.q}"${jobIntent.location ? ` in ${jobIntent.location}` : ""}. Try broader terms on Find Jobs.`,
            jobs
          ),
        ]);
        return;
      }

      // 2. Missing info check
      if (/^(what('?s| is) missing|check( my)? profile|missing|status)\b/i.test(text) && text.length < 60) {
        setMessages((prev) => [...prev, createMsg("assistant", summarizeMissing(profile))]);
        return;
      }

      // 3. Explicit removal intent (e.g. "Remove PHP from my skills")
      const removals = detectRemovalProposals(text, profile);
      if (removals.length > 0) {
        applyDiffResult(removals, profile, true);
        return;
      }

      // 4. AI / structured extraction + semantic comparison against Master Profile
      const extraction = await extractProfileFromText(text, {});
      const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];
      applyDiffResult(extracted, profile, text);
    } catch (err) {
      setError(err?.message || "Unable to analyze your message right now.");
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", "I could not process that request. Please try again with your career details or job search query."),
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || loading) return;

    setError("");
    setSavedNotice("");
    setMessages((prev) => [...prev, createMsg("user", `Uploaded document: ${file.name}`)]);
    setLoading(true);
    try {
      const profile = getProfileData();
      const extraction = await extractProfileFromDocument(file, {});
      const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];
      applyDiffResult(extracted, profile, true);
    } catch (err) {
      setError(err?.message || "Unable to parse this document.");
    } finally {
      setLoading(false);
    }
  }

  function handleStartEdit(idx, proposal) {
    setEditingIdx(idx);
    const val = typeof proposal.proposedValue === "string"
      ? proposal.proposedValue
      : JSON.stringify(proposal.proposedValue, null, 2);
    setEditValue(val);
  }

  function handleSaveEdit(idx) {
    let value = editValue.trim();
    if (!value) return setError("Enter a value or reject this suggestion.");
    if (typeof proposals[idx].proposedValue !== "string") {
      try {
        value = JSON.parse(value);
        if (!value || typeof value !== "object") throw new Error();
      } catch {
        return setError("Check the record format. Your edits are still here.");
      }
    }
    setError("");
    setProposals(prev => prev.map((item, i) => i === idx ? { ...item, proposedValue: value } : item));
    setEditingIdx(-1);
    setEditValue("");
  }

  async function applyProposals(list) {
    if (loading) return;
    if (editingIdx !== -1) return setError("Finish editing before approving.");
    list = list.filter(item => !["NEEDS_CLARIFICATION", "UNCHANGED"].includes(item.action));
    if (!list.length) return setError("Clarify the suggested information first.");
    setLoading(true);
    setSavedNotice("");
    setError("");
    try {
      const regular = [];
      let currentProfile = getProfileData();
      let deletedDirect = 0;

      for (const item of list) {
        if (item.action === "DELETE" && !item.recordId && (item.path === "technicalSkills" || item.path === "softSkills")) {
          const target = String(item.oldValue || item.proposedValue || "").trim().toLowerCase();
          if (Array.isArray(currentProfile[item.path])) {
            currentProfile[item.path] = currentProfile[item.path].filter((s) => {
              const name = (typeof s === "string" ? s : s?.skillName || s?.name || "").trim().toLowerCase();
              return name !== target;
            });
            deletedDirect += 1;
          }
        } else {
          regular.push(item);
        }
      }

      if (regular.length) currentProfile = prepareApprovedProfile(currentProfile, regular);
      if (!regular.length && !deletedDirect) throw new Error("Clarify these suggestions before approving.");
      await commitApprovedProfile(currentProfile);

      const appliedIds = new Set(list.map((i) => i._uid));
      setProposals((prev) => prev.filter((p) => !appliedIds.has(p._uid)));
      setSavedNotice("Approved details saved to your Master Profile.");
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", `Saved ${list.length} approved change(s) to your Master Profile.`),
      ]);
      onProfileUpdated?.();
    } catch (err) {
      setError(err?.message || "Unable to save approved profile updates.");
    } finally {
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
    <section className={s.box} aria-label="AI Career Assistant">
      {reviewing ? (
        <h1>Please review the extracted information, fill in missing details or make corrections before continuing.</h1>
      ) : <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={18} />
          <h2 style={{ margin: 0, fontSize: 18 }}>{returning ? "Update your information" : "Tell us about yourself"}</h2>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            style={{ display: "none" }}
            onChange={handleFileUpload}
          />
          <button
            type="button"
            className={s.line}
            style={{ padding: "6px 12px", fontSize: 13 }}
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
          >
            <Upload size={14} /> Upload Resume/CV
          </button>
          <button
            type="button"
            className={s.line}
            style={{ padding: "6px 12px", fontSize: 13 }}
            onClick={() => {
              const p = getProfileData();
              setMessages((prev) => [...prev, createMsg("assistant", summarizeMissing(p))]);
            }}
          >
            Check missing info
          </button>
        </div>
      </div>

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
            <LoaderCircle size={14} /> Analyzing against your Master Profile…
          </div>
        )}
      </div>

      </>}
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
          {proposals.map((p, idx) => (
            <div
              key={p._uid || idx}
              style={{
                display: "grid",
                gap: 6,
                padding: 10,
                borderRadius: 8,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                fontSize: 13,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 7px",
                      borderRadius: 999,
                      background: p.action === "DELETE" ? "#fee2e2" : "color-mix(in srgb, var(--accent-primary) 14%, var(--bg-surface))",
                      color: p.action === "DELETE" ? "#b91c1c" : "var(--accent-primary)",
                    }}
                  >
                    {p.action || "ADD"}
                  </span>
                  <strong>{p.fieldLabel || p.label || p.path || "Profile update"}</strong>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => applyProposals([p])}>
                    <Check size={12} /> Approve
                  </button>
                  {p.action !== "DELETE" && (
                    <button type="button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => handleStartEdit(idx, p)}>
                      <Pencil size={12} /> Edit
                    </button>
                  )}
                  <button type="button" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => handleRejectOne(p._uid)}>
                    <X size={12} /> Reject
                  </button>
                </div>
              </div>
              {p.oldValue && (
                <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                  Existing: <em>{typeof p.oldValue === "string" ? p.oldValue : JSON.stringify(p.oldValue)}</em>
                </div>
              )}
              {editingIdx === idx ? (
                <div style={{ display: "grid", gap: 6 }}>
                  <textarea rows={3} value={editValue} onChange={(e) => setEditValue(e.target.value)} />
                  <button type="button" className={s.primary} style={{ justifySelf: "start", padding: "6px 12px" }} onClick={() => handleSaveEdit(idx)}>
                    Apply Edit
                  </button>
                </div>
              ) : (
                <div>
                  {p.action === "DELETE" ? "Remove: " : "Proposed: "}
                  <strong>
                    {typeof p.proposedValue === "string"
                      ? p.proposedValue
                      : JSON.stringify(p.proposedValue)}
                  </strong>
                </div>
              )}
            </div>
          ))}
          <div className={s.row}>
            <button type="button" className={s.primary} onClick={() => applyProposals(proposals)}>
              <Check size={15} /> Approve All
            </button>
            <button type="button" onClick={handleRejectAll}>
              <X size={15} /> Reject All
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="auth-message is-error" role="alert">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="auth-message is-success" role="status" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <span>{savedNotice}</span>
          <span style={{ display: "flex", gap: 10 }}>
            <Link href="/candidate/resume">Open Resume Builder →</Link>
            <Link href="/candidate/cv">Open CV Builder →</Link>
          </span>
        </div>
      )}

      {!reviewing && <form onSubmit={handleSend} style={{ display: "grid", gap: 8 }}>
        <textarea rows={5}
          aria-label="Career information"
          placeholder="Describe your education, experience, skills, achievements, projects and certifications."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button type="submit" className={s.primary} disabled={loading || !input.trim()} style={{ whiteSpace: "nowrap" }}>
          <Send size={15} /> Extract Information
        </button>
      </form>}
    </section>
  );
}
