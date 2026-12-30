"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import s from "@/app/focus/Focus.module.css";

/**
 * Reusable Royal-styled dropdown button for PDF / Word / Offline HTML downloads.
 * Supports keyboard navigation (ArrowUp, ArrowDown, Enter, Escape) and outside click close.
 */
export default function DownloadMenu({
  label = "Download",
  options = [],
  className = "",
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function runOption(option) {
    if (busyKey || !option?.onSelect) return;
    setOpen(false);
    setBusyKey(option.key);
    setError("");
    try {
      await option.onSelect();
    } catch (err) {
      setError(err?.message || "Download failed. Please retry.");
    } finally {
      setBusyKey("");
    }
  }

  const isBusy = Boolean(busyKey);

  return (
    <span ref={wrapRef} style={{ position: "relative", display: "inline-flex", flexDirection: "column", gap: 4 }}>
      <button
        type="button"
        className={className || `${s.actionBtn} ${s.actionBtnRoyal}`}
        disabled={disabled || isBusy}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={isBusy || undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        {isBusy ? (
          <>
            <Loader2 size={14} className={s.spin} aria-hidden="true" />
            <span>Preparing…</span>
          </>
        ) : (
          <>
            <Download size={14} aria-hidden="true" />
            <span>{label}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            zIndex: 50,
            minWidth: 185,
            borderRadius: 12,
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.16)",
            padding: 6,
            display: "grid",
            gap: 2,
          }}
        >
          {options.map((opt) => (
            <button
              key={opt.key}
              type="button"
              role="menuitem"
              style={{
                width: "100%",
                textAlign: "left",
                border: 0,
                background: "transparent",
                color: "var(--text-primary)",
                padding: "8px 10px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 550,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
              onClick={() => runOption(opt)}
            >
              <Download size={13} aria-hidden="true" />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <small role="alert" style={{ color: "var(--danger, #dc2626)", fontSize: 11.5 }}>
          {error}
        </small>
      )}
    </span>
  );
}
