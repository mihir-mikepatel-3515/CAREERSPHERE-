"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { PORTFOLIO_TEMPLATES } from "@/data/portfolioTemplates";
import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import { sample } from "./Gallery";
import v from "./Welcome.module.css";

const FEATURED_PORTFOLIO_IDS = [
  ["wix-ux-product", "Bento Grid", "Modular card-based grid for product designers and developers."],
  ["wix-ai-engineer", "Aurora", "Modern dark gradient dashboard for technology and AI roles."],
  ["wix-web-dev", "Terminal Arcade", "Developer terminal rail with command prompt and stack matrix."],
  ["wix-saas-architect", "Classic Professional", "Structured corporate layout with clean architectural lines."],
  ["wix-brand-identity", "Fresh Minimal", "Content-focused minimal grid with crisp typography."],
  ["wix-photography", "Dark Elegance", "Premium dark gallery layout with widescreen project plates."],
];

const INTERVAL_MS = 3800;

export default function PortfolioCarousel() {
  const rootRef = useRef(null);
  const touchStartX = useRef(null);

  const items = useMemo(
    () =>
      FEATURED_PORTFOLIO_IDS.map(([id, displayName, shortDesc]) => {
        const meta = PORTFOLIO_TEMPLATES.find((t) => t.id === id) || PORTFOLIO_TEMPLATES[0];
        return { ...meta, id, displayName, shortDesc };
      }),
    []
  );

  const [visibleCount, setVisibleCount] = useState(3);
  const [index, setIndex] = useState(0);
  const [instant, setInstant] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [pausedByInteraction, setPausedByInteraction] = useState(false);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [preview, setPreview] = useState(null);
  const dialogRef = useRef(null);

  const total = items.length;
  const activeDot = total ? ((index % total) + total) % total : 0;
  const isAutoRunning = playing && !pausedByInteraction && inView && !reducedMotion && total > 1;

  useEffect(() => {
    const syncViewport = () => {
      const w = window.innerWidth;
      setVisibleCount(w <= 640 ? 1 : w <= 1024 ? 2 : 3);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) setPlaying(false);
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);

    let visible = true;
    const syncVis = () => setInView(visible && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        syncVis();
      },
      { threshold: 0.15 }
    );
    if (rootRef.current) observer.observe(rootRef.current);
    document.addEventListener("visibilitychange", syncVis);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVis);
    };
  }, []);

  useEffect(() => {
    if (!isAutoRunning) return;
    const id = setInterval(() => {
      setInstant(false);
      setIndex((prev) => prev + 1);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, [isAutoRunning]);

  useEffect(() => {
    if (!instant) return;
    const frame = requestAnimationFrame(() => setInstant(false));
    return () => cancelAnimationFrame(frame);
  }, [instant]);

  useEffect(() => {
    if (preview && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [preview]);

  function step(delta) {
    if (!total) return;
    if (delta < 0 && index === 0) {
      setInstant(true);
      setIndex(total);
      requestAnimationFrame(() => {
        setInstant(false);
        setIndex(total - 1);
      });
      return;
    }
    setInstant(false);
    setIndex((prev) => prev + delta);
  }

  function handleTransitionEnd() {
    if (index >= total) {
      setInstant(true);
      setIndex(index % total);
    }
  }

  const extended = useMemo(
    () => (total ? [...items, ...items.slice(0, visibleCount)] : []),
    [items, total, visibleCount]
  );

  return (
    <div
      ref={rootRef}
      className={v.carouselShell}
      style={{ "--vis": visibleCount }}
      onMouseEnter={() => setPausedByInteraction(true)}
      onMouseLeave={() => setPausedByInteraction(false)}
      onFocusCapture={() => setPausedByInteraction(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPausedByInteraction(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
      onTouchStart={(e) => {
        setPausedByInteraction(true);
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        const end = e.changedTouches[0]?.clientX ?? null;
        if (start != null && end != null && Math.abs(start - end) > 40) {
          step(start > end ? 1 : -1);
        }
        touchStartX.current = null;
        setPausedByInteraction(false);
      }}
    >
      <div className={v.carouselViewport}>
        <div
          className={v.carouselTrack}
          onTransitionEnd={handleTransitionEnd}
          style={{
            transform: `translate3d(calc(${-index} * (100% + 16px) / var(--vis)), 0, 0)`,
            transition: instant || reducedMotion ? "none" : undefined,
          }}
        >
          {extended.map((item, i) => (
            <article key={`${item.id}-${i}`} className={`${v.tile} ${v.carouselCard}`}>
              <div
                role="button"
                tabIndex={0}
                className={v.carouselPreviewBtn}
                onClick={() => setPreview(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPreview(item);
                  }
                }}
                aria-label={`Preview ${item.displayName} portfolio template`}
              >
                <div className={v.portfolioMiniFrame} aria-hidden="true" style={{ pointerEvents: "none" }}>
                  <PortfolioPreview
                    profile={sample}
                    template={item.id}
                    isMiniature
                    customizations={{
                      title: sample.personalInfo.fullName,
                      tagline: sample.professionalHeadline,
                    }}
                  />
                </div>
                <strong>{item.displayName}</strong>
              </div>
              <small>{item.shortDesc}</small>
              <Link href={`/candidate/portfolio?template=${encodeURIComponent(item.id)}`}>
                Use This Template →
              </Link>
            </article>
          ))}
        </div>
      </div>

      <div className={v.carouselControls}>
        <button
          type="button"
          className={v.carouselNavBtn}
          aria-label="Previous portfolio template"
          onClick={() => step(-1)}
        >
          <ChevronLeft size={18} />
        </button>

        <div className={v.carouselDots} role="tablist" aria-label="Portfolio template slides">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={i === activeDot}
              aria-label={`Show ${item.displayName} template`}
              className={`${v.carouselDot} ${i === activeDot ? v.carouselDotActive : ""}`}
              onClick={() => {
                setInstant(false);
                setIndex(i);
              }}
            />
          ))}
        </div>

        <div className={v.carouselRightControls}>
          <button
            type="button"
            className={v.carouselPauseBtn}
            aria-label={playing ? "Pause portfolio carousel" : "Play portfolio carousel"}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            <span>{playing ? "Pause" : "Play"}</span>
          </button>
          <button
            type="button"
            className={v.carouselNavBtn}
            aria-label="Next portfolio template"
            onClick={() => step(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {preview && (
        <dialog
          ref={dialogRef}
          closedby="any"
          className={v.dialog}
          onClose={() => setPreview(null)}
          aria-label={`${preview.displayName} portfolio preview`}
        >
          <div>
            <strong>{preview.displayName}</strong>
            <Link href={`/candidate/portfolio?template=${encodeURIComponent(preview.id)}`}>
              Use This Template
            </Link>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              Close
            </button>
          </div>
          <div style={{ overflow: "auto", maxHeight: "76dvh", borderRadius: 10 }}>
            <PortfolioPreview
              profile={sample}
              template={preview.id}
              customizations={{
                title: sample.personalInfo.fullName,
                tagline: sample.professionalHeadline,
              }}
            />
          </div>
        </dialog>
      )}
    </div>
  );
}
