"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, RefreshCw, X } from "lucide-react";
import { resumeImprovementFields } from "@/lib/resumeImprovement.mjs";
import RoyalLoader from "../components/common/RoyalLoader";
import s from "./Focus.module.css";

export default function ResumeImprovement({ snapshot, target, onApply, undo, remember }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const [review, setReview] = useState(null);
  const [decisions, setDecisions] = useState({}); // key -> "pending" | "approved" | "rejected"
  const [edits, setEdits] = useState({}); // key -> string
  const [editingKey, setEditingKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => () => pending.current?.abort(), []);

  function close() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setEditingKey("");
  }

  async function improve() {
    if (pending.current) return;
    setMessage("");
    setReview(null);
    setDecisions({});
    setEdits({});
    setEditingKey("");
    if (dialog.current && !dialog.current.open) dialog.current.showModal();

    const fields = resumeImprovementFields(snapshot);
    if (!fields.length) {
      setMessage("Add resume text before requesting improvements.");
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const response = await fetch("/api/resume/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        body: JSON.stringify({
          fields: fields.map(({ key, kind, value }) => ({ key, kind, value })),
          target: target?.slice(0, 2500),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not improve this resume.");
      if (controller.signal.aborted) return;

      const labels = new Map(fields.map((item) => [item.key, item.label]));
      const changes = (result.changes || []).map((change) => ({
        ...change,
        label: labels.get(change.key) || change.key,
      }));
      const initialDecisions = {};
      for (const c of changes) initialDecisions[c.key] = "pending";
      setDecisions(initialDecisions);
      setReview({
        changes,
        provider: result.provider,
        fallback: result.fallbackUsed,
      });
      if (!changes.length) setMessage("No safe wording changes were found.");
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(error.name === "TimeoutError" ? "The provider timed out. Try again." : error.message);
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function setStatus(key, status) {
    setDecisions((prev) => ({ ...prev, [key]: status }));
    if (status !== "editing") setEditingKey("");
  }

  function approveAll() {
    if (!review?.changes?.length) return;
    const next = {};
    for (const c of review.changes) next[c.key] = "approved";
    setDecisions(next);
    setEditingKey("");
  }

  function rejectAll() {
    if (!review?.changes?.length) return;
    const next = {};
    for (const c of review.changes) next[c.key] = "rejected";
    setDecisions(next);
    setEditingKey("");
  }

  const changes = review?.changes || [];
  const approvedChanges = changes
    .filter((c) => decisions[c.key] === "approved")
    .map((c) => ({
      ...c,
      after: edits[c.key] !== undefined ? edits[c.key] : c.after,
    }));
  const approvedCount = approvedChanges.length;
  const rejectedCount = changes.filter((c) => decisions[c.key] === "rejected").length;
  const pendingCount = changes.length - approvedCount - rejectedCount;

  function applyApproved() {
    if (!approvedChanges.length) {
      setMessage("Approve at least one change before applying.");
      return;
    }
    if (!onApply(approvedChanges, false)) {
      setMessage("The draft changed or could not be saved. Reopen AI Improve to review the latest text.");
      return;
    }
    remember(approvedChanges);
    dialog.current?.close();
  }

  return (
    <>
      <button type="button" onClick={improve}>AI Improve</button>
      {undo && (
        <button
          type="button"
          onClick={() => {
            if (onApply(undo, true)) remember(null);
          }}
        >
          Undo AI Improvement
        </button>
      )}

      <dialog
        ref={dialog}
        className={`${s.gate} ${s.updateDialog}`}
        aria-labelledby="resume-improvement-title"
        onClose={close}
        style={{
          width: "min(900px, 95vw)",
          maxHeight: "90dvh",
          borderRadius: 18,
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
          padding: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
          <h2 id="resume-improvement-title" style={{ margin: 0 }}>AI Resume Improvement Review</h2>
          <button
            type="button"
            aria-label="Close review modal"
            onClick={() => dialog.current?.close()}
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              width: 34, height: 34, borderRadius: 10, border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer",
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {busy && (
          <div role="status" style={{ padding: "16px 0" }}>
            <RoyalLoader variant="inline" label="Analyzing and improving your complete resume…" />
          </div>
        )}
        {message && <p role="status" style={{ color: "var(--text-secondary)", fontSize: 13.5 }}>{message}</p>}

        {!!changes.length && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 600 }}>
                {approvedCount} approved · {pendingCount} pending · {rejectedCount} rejected
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button type="button" className={s.line} onClick={approveAll}>
                  Approve All Valid Improvements
                </button>
                <button type="button" className={s.line} onClick={rejectAll}>
                  Reject All
                </button>
                <button type="button" className={s.line} onClick={improve}>
                  <RefreshCw size={13} aria-hidden="true" /> Retry
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: 12, maxHeight: "52dvh", overflowY: "auto", paddingRight: 4 }}>
              {changes.map(({ key, label, before, after }) => {
                const status = decisions[key] || "pending";
                const currentAfter = edits[key] !== undefined ? edits[key] : after;
                const borderColor = status === "approved"
                  ? "rgba(21, 128, 61, 0.55)"
                  : status === "rejected"
                    ? "rgba(220, 38, 38, 0.4)"
                    : "var(--border-subtle)";
                return (
                  <section
                    key={key}
                    aria-label={label}
                    className={s.box}
                    style={{ borderColor, display: "grid", gap: 10 }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: 15 }}>{label}</h3>
                      <span
                        style={{
                          fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, textTransform: "capitalize",
                          background: status === "approved" ? "rgba(21, 128, 61, 0.14)" : status === "rejected" ? "rgba(220, 38, 38, 0.12)" : "var(--bg-app)",
                          color: status === "approved" ? "#15803d" : status === "rejected" ? "#dc2626" : "var(--text-secondary)",
                        }}
                      >
                        {status}
                      </span>
                    </div>

                    <div className={s.fields}>
                      <div>
                        <strong style={{ fontSize: 12, color: "var(--text-secondary)" }}>Original</strong>
                        <p className={s.improvementText}>{before}</p>
                      </div>
                      <div>
                        <strong style={{ fontSize: 12, color: "var(--accent-primary)" }}>AI Improved</strong>
                        {editingKey === key ? (
                          <textarea
                            aria-label={`Edit improved text for ${label}`}
                            rows={3}
                            value={currentAfter}
                            onChange={(e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }))}
                            style={{
                              width: "100%", padding: 8, borderRadius: 8,
                              border: "1px solid var(--border-subtle)",
                              background: "var(--input-bg)", color: "var(--text-primary)", font: "inherit",
                            }}
                          />
                        ) : (
                          <p className={s.improvementText}>{currentAfter}</p>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className={status === "approved" ? s.primary : s.line}
                        onClick={() => setStatus(key, "approved")}
                      >
                        <Check size={14} aria-hidden="true" /> Approve
                      </button>
                      <button
                        type="button"
                        className={s.line}
                        onClick={() => {
                          if (editingKey === key) {
                            setStatus(key, "approved");
                          } else {
                            setEditingKey(key);
                          }
                        }}
                      >
                        <Pencil size={14} aria-hidden="true" /> {editingKey === key ? "Save Edit & Approve" : "Edit Manually"}
                      </button>
                      <button
                        type="button"
                        className={s.line}
                        onClick={() => setStatus(key, "rejected")}
                      >
                        <X size={14} aria-hidden="true" /> Reject
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          </>
        )}

        <div className={s.row} style={{ marginTop: 14, justifyContent: "flex-end", gap: 8 }}>
          <button type="button" className={s.line} onClick={() => dialog.current?.close()}>Cancel</button>
          {!!changes.length && (
            <button
              type="button"
              className={s.primary}
              disabled={approvedCount === 0}
              onClick={applyApproved}
            >
              Apply Approved Changes &amp; Regenerate Resume ({approvedCount})
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
