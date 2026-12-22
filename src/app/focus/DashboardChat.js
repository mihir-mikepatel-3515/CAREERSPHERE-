"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Check, LoaderCircle, Pencil, Send, Sparkles, X } from "lucide-react";
import {
  approveProfileProposal,
  createProfileProposals,
  getProfileCompletionDetails,
  getProfileData,
} from "@/lib/profileManager";
import { extractProfileFromText } from "@/lib/profileExtraction";
import { getCurrentMember } from "@/lib/memberAuth";
import s from "./Focus.module.css";

function createMsg(role, text) {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text };
}

function summarizeMissing(profile) {
  const details = getProfileCompletionDetails(profile);
  const missing = Array.isArray(details?.incompleteSections) ? details.incompleteSections : [];
  if (!missing.length) {
    return "Your profile has the core sections needed for a Resume or CV. You can still share new projects, roles, or skills to add them.";
  }
  return `Missing or incomplete sections: ${missing.slice(0, 5).map((m) => m.label || m.title || m).join(", ")}. Paste any details below and I will organize them for your review.`;
}

export default function DashboardChat({ onProfileUpdated }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [proposals, setProposals] = useState([]);
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editValue, setEditValue] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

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
          `Hi ${displayName}. Share your work history, education, skills, or projects below—or ask what is missing for your Resume or CV. Nothing is saved until you approve it.`
        ),
      ]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
      const lower = text.toLowerCase();
      if (/^(what('?s| is) missing|check( my)? profile|missing|status)\b/i.test(lower) && text.length < 60) {
        setMessages((prev) => [...prev, createMsg("assistant", summarizeMissing(profile))]);
        setLoading(false);
        return;
      }

      const extraction = await extractProfileFromText(text, {});
      const extracted = Array.isArray(extraction?.proposals) ? extraction.proposals : [];

      if (extracted.length > 0) {
        setProposals(extracted.map((p) => ({ ...p, selected: true })));
        setMessages((prev) => [
          ...prev,
          createMsg(
            "assistant",
            `I organized ${extracted.length} profile update(s) below. Review, edit, or approve them to save to your profile.`
          ),
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          createMsg(
            "assistant",
            `${summarizeMissing(profile)} Try sharing specific details like: "Worked as Frontend Developer at Acme (2022–2025), skills: React, TypeScript."`
          ),
        ]);
      }
    } catch (err) {
      setError(err?.message || "Unable to analyze your message right now.");
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", "I could not extract structured fields from that message. Please try again with your role, education, or skills."),
      ]);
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
    setProposals((prev) =>
      prev.map((p, i) => {
        if (i !== idx) return p;
        let nextVal = editValue;
        if (typeof p.proposedValue !== "string") {
          try {
            nextVal = JSON.parse(editValue);
          } catch {
            nextVal = p.proposedValue;
          }
        }
        return { ...p, proposedValue: nextVal };
      })
    );
    setEditingIdx(-1);
    setEditValue("");
  }

  async function handleApproveSelected() {
    const selected = proposals.filter((p) => p.selected);
    if (!selected.length) return;
    setError("");
    try {
      const createdRes = createProfileProposals(selected, "AI_TEXT");
      const createdList = Array.isArray(createdRes?.proposals) ? createdRes.proposals : [];
      if (!createdList.length && createdRes?.message) {
        throw new Error(createdRes.message);
      }
      for (const item of createdList) {
        const res = approveProfileProposal(item.id);
        if (res && !res.success) {
          throw new Error(res.message || "Unable to apply approved update.");
        }
      }
      setProposals([]);
      setSavedNotice("Approved details saved to your profile.");
      setMessages((prev) => [
        ...prev,
        createMsg("assistant", `Saved ${selected.length} approved update(s) to your profile. You can now create or update your Resume or CV.`),
      ]);
      onProfileUpdated?.();
    } catch (err) {
      setError(err?.message || "Unable to save approved profile updates.");
    }
  }

  function handleRejectAll() {
    setProposals([]);
    setEditingIdx(-1);
    setMessages((prev) => [
      ...prev,
      createMsg("assistant", "Discarded those suggestions. Your saved profile was not changed."),
    ]);
  }

  return (
    <section className={s.box} aria-label="AI Career Assistant">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={18} />
          <h2 style={{ margin: 0, fontSize: 18 }}>AI Profile &amp; Resume Assistant</h2>
        </div>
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

      <div
        role="log"
        aria-live="polite"
        style={{
          display: "grid",
          gap: 10,
          maxHeight: 240,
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
              maxWidth: "85%",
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
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-secondary)" }}>
            <LoaderCircle size={14} /> Organizing your details…
          </div>
        )}
      </div>

      {proposals.length > 0 && (
        <div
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
          <strong style={{ fontSize: 14 }}>Review before saving (not saved yet)</strong>
          {proposals.map((p, idx) => (
            <div
              key={p.id || idx}
              style={{
                display: "grid",
                gap: 6,
                padding: 8,
                borderRadius: 8,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                fontSize: 13,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <label className={s.check} style={{ margin: 0, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(p.selected)}
                    onChange={() =>
                      setProposals((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, selected: !item.selected } : item))
                      )
                    }
                  />
                  <strong>{p.label || p.fieldPath || "Profile update"}</strong>
                </label>
                <button
                  type="button"
                  style={{ padding: "4px 8px", fontSize: 12 }}
                  onClick={() => handleStartEdit(idx, p)}
                >
                  <Pencil size={12} /> Edit
                </button>
              </div>
              {editingIdx === idx ? (
                <div style={{ display: "grid", gap: 6 }}>
                  <textarea
                    rows={3}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                  />
                  <button type="button" className={s.primary} style={{ justifySelf: "start", padding: "6px 12px" }} onClick={() => handleSaveEdit(idx)}>
                    Apply Edit
                  </button>
                </div>
              ) : (
                <div style={{ color: "var(--text-secondary)" }}>
                  {typeof p.proposedValue === "string"
                    ? p.proposedValue
                    : JSON.stringify(p.proposedValue)}
                </div>
              )}
            </div>
          ))}
          <div className={s.row}>
            <button type="button" className={s.primary} onClick={handleApproveSelected}>
              <Check size={15} /> Approve &amp; Save
            </button>
            <button type="button" onClick={handleRejectAll}>
              <X size={15} /> Reject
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

      <form onSubmit={handleSend} style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          aria-label="Message AI assistant"
          placeholder="Paste experience, education, skills, or ask what's missing…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button type="submit" className={s.primary} disabled={loading || !input.trim()} style={{ whiteSpace: "nowrap" }}>
          <Send size={15} /> Send
        </button>
      </form>
    </section>
  );
}
