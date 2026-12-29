"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import StudioPaper from "./StudioPaper";
import { getSampleProfile } from "@/data/templateSamples";
import v from "./Welcome.module.css";

export default function TemplatePreviewModal({
  designs = [],
  index = 0,
  profile,
  order,
  colors = {},
  onSelectColor,
  onNavigate,
  choose,
  urlFor,
  onClose,
}) {
  const [zoom, setZoom] = useState(0.85);
  const design = designs[index];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e) => {
      if (e.key === "Escape") onClose?.();
      if (e.key === "ArrowLeft" && designs.length > 1) {
        onNavigate?.((index - 1 + designs.length) % designs.length);
      }
      if (e.key === "ArrowRight" && designs.length > 1) {
        onNavigate?.((index + 1) % designs.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [designs.length, index, onClose, onNavigate]);

  if (!design) return null;
  const activeColor = colors[design.id] || design.defaultAccent;
  const sampleSource =
    profile?.personalInfo?.fullName || profile?.professionalHeadline ? profile : getSampleProfile(design.sampleKey);
  const designWithAccent = { ...design, accent: activeColor };
  const paletteColors = design.palette || [design.defaultAccent];

  return (
    <div
      className={v.tplModalBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={v.tplModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tpl-preview-title"
      >
        <header className={v.tplModalHead}>
          <div className={v.tplModalTitleWrap}>
            <h2 id="tpl-preview-title">{design.name}</h2>
            <p>{design.description}</p>
          </div>
          <div className={v.tplModalActions}>
            <div className={v.tplZoomGroup} aria-label="Preview zoom">
              <button
                type="button"
                className={v.tplIconBtn}
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
              >
                <ZoomOut size={16} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className={v.tplIconBtn}
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.15).toFixed(2))))}
              >
                <ZoomIn size={16} />
              </button>
            </div>
            {designs.length > 1 && (
              <div className={v.tplNavGroup}>
                <button
                  type="button"
                  className={v.tplIconBtn}
                  aria-label="Previous template"
                  onClick={() => onNavigate?.((index - 1 + designs.length) % designs.length)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className={v.tplIconBtn}
                  aria-label="Next template"
                  onClick={() => onNavigate?.((index + 1) % designs.length)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
            <button
              type="button"
              className={v.tplIconBtn}
              aria-label="Close preview"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className={v.tplModalBody}>
          <div
            className={v.tplPreviewScale}
            style={{
              width: Math.round(794 * zoom),
              minHeight: Math.round(1123 * zoom),
            }}
          >
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                width: 794,
              }}
            >
              <StudioPaper
                template={design.id}
                profile={sampleSource}
                customization={{ accentColor: activeColor, order }}
              />
            </div>
          </div>
        </div>

        <footer className={v.tplModalFoot}>
          <div className={v.tplModalMeta}>
            {design.monochrome ? (
              <span className={v.tplMonoLabel}>Monochrome</span>
            ) : (
              <div className={v.tplSwatches} role="group" aria-label="Template accent colors">
                {paletteColors.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={v.tplSwatch}
                    data-active={activeColor === col ? "true" : undefined}
                    style={{ background: col }}
                    aria-label={`Select color ${col}`}
                    onClick={() => onSelectColor?.(design.id, col)}
                  />
                ))}
              </div>
            )}
            <span className={v.tplFormatBadge}>PDF</span>
          </div>
          {choose ? (
            <button
              type="button"
              className={v.tplPrimaryCta}
              onClick={() => choose(design.id, activeColor)}
            >
              Use This Template →
            </button>
          ) : (
            <Link className={v.tplPrimaryCta} href={urlFor(designWithAccent)}>
              Use This Template →
            </Link>
          )}
        </footer>
      </div>
    </div>
  );
}
