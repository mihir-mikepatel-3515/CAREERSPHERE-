"use client";

import { useEffect, useState } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";

export default function Modal({ open = false, title, children, onClose, size = "lg", footer }) {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") {
        if (fullscreen) {
          setFullscreen(false);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, fullscreen, onClose]);

  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          if (fullscreen) {
            setFullscreen(false);
          } else {
            onClose?.();
          }
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        className={`cs-themed-dialog flex flex-col overflow-hidden shadow-2xl ${
          fullscreen
            ? "h-[96vh] w-[96vw] max-w-none rounded-xl"
            : `max-h-[90vh] w-full ${widths[size] || widths.lg} rounded-2xl`
        }`}
      >
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-slate-900">{title}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              aria-label={fullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
              title={fullscreen ? "Exit fullscreen" : "Maximize fullscreen"}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setFullscreen(false);
                onClose?.();
              }}
              aria-label="Close dialog"
              title="Close"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <X size={19} />
            </button>
          </div>
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer ? <footer className="border-t border-slate-200 px-5 py-4">{footer}</footer> : null}
      </section>
    </div>
  );
}
