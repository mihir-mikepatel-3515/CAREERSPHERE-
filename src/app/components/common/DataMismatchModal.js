"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, X } from "lucide-react";

/**
 * Reusable conflict-resolution dialog shown when incoming AI-extracted or
 * document-level data conflicts with the authenticated user's approved Master Profile.
 */
export default function DataMismatchModal({
  open = false,
  conflicts = [],
  onCancel,
  onConfirm,
}) {
  const [resolutions, setResolutions] = useState(() =>
    Object.fromEntries(
      conflicts.map((c) => [
        c.id,
        { action: c.severity === "critical" ? "" : "use_new", editedValue: c.newValue },
      ])
    )
  );

  if (!open || !conflicts.length) return null;

  const unresolvedCritical = conflicts.some(
    (c) => c.severity === "critical" && !resolutions[c.id]?.action
  );

  function setAction(id, action, newValue) {
    setResolutions((prev) => ({
      ...prev,
      [id]: {
        action,
        editedValue: prev[id]?.editedValue ?? newValue,
      },
    }));
  }

  function setEdited(id, editedValue) {
    setResolutions((prev) => ({
      ...prev,
      [id]: {
        action: "edit",
        editedValue,
      },
    }));
  }

  const node = (
    <div
      role="presentation"
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--overlay, rgba(15, 23, 42, 0.56))",
        display: "grid",
        placeItems: "center",
        padding: 16,
        zIndex: "var(--z-modal, 90)",
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-mismatch-title"
        style={{
          width: "min(680px, 100%)",
          maxHeight: "88dvh",
          overflowY: "auto",
          borderRadius: 18,
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
          color: "var(--text-primary)",
          boxShadow: "var(--shadow-modal, 0 24px 64px rgba(15, 23, 42, 0.18))",
          padding: 24,
          display: "grid",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <AlertTriangle size={20} style={{ color: "var(--warning)", flexShrink: 0, marginTop: 2 }} />
            <div>
              <h2 id="data-mismatch-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                Data Mismatch Found — Review Before Continuing
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "var(--text-secondary)" }}>
                Incoming values conflict with your approved Master Profile. Choose how to resolve each item before continuing.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cancel mismatch review"
            onClick={() => onCancel?.()}
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {conflicts.map((conflict) => {
            const res = resolutions[conflict.id] || { action: "", editedValue: conflict.newValue };
            return (
              <article
                key={conflict.id}
                style={{
                  borderRadius: 12,
                  border: `1px solid ${conflict.severity === "critical" ? "var(--danger)" : "var(--border-subtle)"}`,
                  background: "var(--bg-app)",
                  padding: 14,
                  display: "grid",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 14 }}>{conflict.fieldLabel}</strong>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 9999,
                      background: conflict.severity === "critical" ? "rgba(185,28,28,0.12)" : "rgba(180,83,9,0.12)",
                      color: conflict.severity === "critical" ? "var(--danger)" : "var(--warning)",
                      textTransform: "uppercase",
                    }}
                  >
                    {conflict.severity}
                  </span>
                </div>

                <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
                  {conflict.reason}
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8, fontSize: 12.5 }}>
                  <div style={{ padding: 8, borderRadius: 8, background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
                    <small style={{ display: "block", color: "var(--text-muted)" }}>Current Saved Value</small>
                    <span>{conflict.currentValue || "—"}</span>
                  </div>
                  <div style={{ padding: 8, borderRadius: 8, background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
                    <small style={{ display: "block", color: "var(--text-muted)" }}>New Value</small>
                    <span>{conflict.newValue || "—"}</span>
                  </div>
                </div>

                {res.action === "edit" && (
                  <input
                    type="text"
                    aria-label={`Edit ${conflict.fieldLabel}`}
                    value={res.editedValue ?? ""}
                    onChange={(e) => setEdited(conflict.id, e.target.value)}
                    style={{
                      height: 36,
                      padding: "0 10px",
                      borderRadius: 8,
                      border: "1px solid var(--accent-primary)",
                      background: "var(--input-bg)",
                      color: "var(--text-primary)",
                    }}
                  />
                )}

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[
                    ["keep_current", "Keep Current"],
                    ["use_new", "Use New"],
                    ["edit", "Edit Manually"],
                    ["exclude", "Exclude"],
                  ].map(([act, label]) => (
                    <button
                      key={act}
                      type="button"
                      aria-pressed={res.action === act}
                      onClick={() => setAction(conflict.id, act, conflict.newValue)}
                      style={{
                        height: 30,
                        padding: "0 10px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        border: `1px solid ${res.action === act ? "var(--accent-primary)" : "var(--border-subtle)"}`,
                        background: res.action === act ? "var(--accent-primary)" : "var(--bg-surface)",
                        color: res.action === act ? "#ffffff" : "var(--text-primary)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>

        <footer style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => onCancel?.()}
            style={{
              height: 38,
              padding: "0 14px",
              borderRadius: 10,
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={unresolvedCritical}
            onClick={() => onConfirm?.(resolutions)}
            style={{
              height: 38,
              padding: "0 16px",
              borderRadius: 10,
              border: 0,
              background: "var(--accent-gradient, #1d4ed8)",
              color: "#ffffff",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: unresolvedCritical ? "not-allowed" : "pointer",
              opacity: unresolvedCritical ? 0.55 : 1,
            }}
          >
            <Check size={15} /> Confirm Selected &amp; Continue
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(node, document.body) : node;
}
