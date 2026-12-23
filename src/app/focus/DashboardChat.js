"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  BriefcaseBusiness,
  Check,
  LoaderCircle,
  Send,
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
  return questions.length ? questions.slice(0, 3).join(" ") + " Skip anything that doesn’t apply." : "Your core profile is up to date.";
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
  const valid = proposals.filter(item => !issueFor(item));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editValue, setEditValue] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const fileInputRef = useRef(null);

  async function loadApproved() {
    const returningMember = await latestProfileState(getCurrentMember()?.id);
    const profile = getProfileData();
    const meaningful = getProfileCompletionDetails(profile).percentage > 0 ||
      Object.values(profile.personalInfo || {}).some(value => typeof value === "string" && value.trim()) ||
      Object.values(profile).some(value => Array.isArray(value) && value.length > 0);
    setCanCheck(returningMember || meaningful);
    return profile;
  }

  useEffect(() => {
    if (!reviewing) queueMicrotask(() => loadApproved().catch(() => setError("Could not refresh your profile. Please reconnect.")));
  }, [reviewing]);

  function applyDiffResult(rawProposals, profile, hadExplicitInput = true) {
    const candidates = filterAndClassifyProposals(rawProposals, profile);
    const classified = candidates.flatMap(item => {
      if (item.action === "DELETE" || item.action === "REORDER") return [item];
      const preview = createProfileProposals([item], "AI_TEXT", true).added?.[0];
      if (!preview) return [];
      return [{ ...item, path: preview.path, section: preview.section, recordId: preview.recordId,
        action: preview.action, oldValue: preview.oldValue, question: preview.question }];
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
      const profile = await loadApproved();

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
              ? `Here are matching jobs${jobIntent.location ? ` in ${jobIntent.location}` : ""}. Click any job to inspect match & tailor your Resume/CV:`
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

      const order = skillOrderRequest(text, profile);
      if (order) return applyDiffResult([order], profile);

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
      const profile = await loadApproved();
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
    setEditValue(proposal.proposedValue ?? "");
  }

  function handleSaveEdit(idx) {
    const item = proposals[idx];
    const updated = { ...item, proposedValue: editValue,
      action: item.action === "NEEDS_CLARIFICATION" ? (item.recordId ? "UPDATE" : "ADD") : item.action };
    const issue = issueFor(updated);
    if (issue) return setError(issue);
    setError("");
    setProposals(prev => prev.map((p,i) => i === idx ? updated : p));
    setEditingIdx(-1);
    setEditValue("");
  }

  async function applyProposals(list) {
    if (loading || saving.current) return;
    if (editingIdx !== -1) return setError("Finish editing before approving.");
    list = list.filter(item => !issueFor(item));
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
            currentProfile[item.path] = currentProfile[item.path].filter((s) => {
              const name = (typeof s === "string" ? s : s?.skillName || s?.name || "").trim().toLowerCase();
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
      setProposals((prev) => prev.filter((p) => !appliedIds.has(p._uid)));
      setSavedNotice("Approved details saved to your Master Profile.");
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", `Saved ${list.length} approved change(s) to your Master Profile.`),
      ]);
      onProfileUpdated?.(before, currentProfile);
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
    <section className={s.box} aria-label="AI Career Assistant">
      {reviewing || (embedded && proposals.length) ? (
        <header className={s.reviewHeader}>
          <h1>Please review the extracted information, fill in missing details or make corrections before continuing.</h1>
          <button type="button" className={s.primary} disabled={!valid.length || loading || editingIdx !== -1}
            onClick={() => applyProposals(valid)}>{loading ? "Saving…" : "Approve All"}</button>
        </header>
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
          {canCheck && <button type="button" className={s.line} disabled={loading} onClick={async () => {
            try {
              const profile = await loadApproved();
              setMessages(prev => [...prev, createMsg("assistant", summarizeMissing(profile))]);
            } catch (err) { setError(err.message); }
          }}>Check Missing Info</button>}
        </div>
      </div>

      {(messages.length > 0 || loading) && <div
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
      </div>}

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
          {valid.length < proposals.length && <p>Items needing clarification will stay here until corrected or rejected.</p>}
          {proposals.map((item, idx) => (
            <ProposalCard key={item._uid} item={item} editing={editingIdx === idx}
              value={editValue} setValue={setEditValue} edit={() => handleStartEdit(idx, item)}
              save={() => handleSaveEdit(idx)} cancel={() => setEditingIdx(-1)}
              approve={() => applyProposals([item])} reject={() => handleRejectOne(item._uid)} />
          ))}
          <div className={s.row}>
            {!reviewing && !embedded && <button onClick={() => router.push("/candidate/profile")}>Review changes</button>}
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
          {!embedded && <span style={{ display: "flex", gap: 10 }}>
            <Link href="/candidate/resume">Open Resume Builder →</Link>
            <Link href="/candidate/cv">Open CV Builder →</Link>
          </span>}
        </div>
      )}

      {!reviewing && !(embedded && proposals.length) && <form onSubmit={handleSend} style={{ display: "grid", gap: 8 }}>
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
