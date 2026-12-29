"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useWebsite } from "@/context/Website";
import { Preview, Sheet } from "./Gallery";
import { designs, sample, url } from "./galleryData";
import v from "./Welcome.module.css";

const CAROUSEL_KEYS = [
  "enhancv-classic-slate",
  "enhancv-modern-cyan-banner",
  "enhancv-executive-navy-sidebar",
  "enhancv-google-tech-bar",
  "enhancv-double-rule-serif",
  "enhancv-swiss-rules",
];

const INTERVAL_MS = 3800;

export default function TemplateCarousel() {
  const { hiddenTemplates = [] } = useWebsite();
  const rootRef = useRef(null);
  const touchStartX = useRef(null);

  const items = useMemo(() => {
    const ordered = CAROUSEL_KEYS.map((id) => designs.find((d) => d.id === id)).filter(
      (d) => d && !hiddenTemplates.includes(d.id)
    );
    return ordered.length ? ordered : designs.filter((d) => !hiddenTemplates.includes(d.id)).slice(0, 6);
  }, [hiddenTemplates]);

  const [visibleCount, setVisibleCount] = useState(3);
  const [index, setIndex] = useState(0);
  const [instant, setInstant] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [pausedByInteraction, setPausedByInteraction] = useState(false);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [preview, setPreview] = useState(null);

  const total = items.length;
  const activeDot = total ? ((index % total) + total) % total : 0;
  const isAutoRunning = playing && !pausedByInteraction && inView && !reducedMotion && total > 1;

  // Responsive visible cards: 3 desktop, 2 tablet, 1 mobile
  useEffect(() => {
    const syncViewport = () => {
      const w = window.innerWidth;
      setVisibleCount(w <= 640 ? 1 : w <= 1024 ? 2 : 3);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  // Pause when outside viewport, tab hidden, or reduced-motion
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

  // Auto-advance one card at a time
  useEffect(() => {
    if (!isAutoRunning) return;
    const id = setInterval(() => {
      setInstant(false);
      setIndex((prev) => prev + 1);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, [isAutoRunning]);

  // Re-enable smooth transition after an instant loop reset
  useEffect(() => {
    if (!instant) return;
    const frame = requestAnimationFrame(() => setInstant(false));
    return () => cancelAnimationFrame(frame);
  }, [instant]);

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

  const extended = useMemo(() => {
    if (!total) return [];
    return [...items, ...items.slice(0, visibleCount)];
  }, [items, total, visibleCount]);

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
          {extended.map((d, i) => (
            <article key={`${d.id}-${i}`} className={`${v.tile} ${v.carouselCard}`}>
              <button type="button" onClick={() => setPreview(d)} aria-label={"Preview " + d.name}>
                <Sheet design={d} profile={sample} />
                <strong>{d.name}</strong>
              </button>
              <small>{d.description || `${d.category} · ${d.twoColumn ? "Double" : "Single"} column`}</small>
              <Link href={url(d)}>Use This Template →</Link>
            </article>
          ))}
        </div>
      </div>

      <div className={v.carouselControls}>
        <button
          type="button"
          className={v.carouselNavBtn}
          aria-label="Previous template"
          onClick={() => step(-1)}
        >
          <ChevronLeft size={18} />
        </button>

        <div className={v.carouselDots} role="tablist" aria-label="Template slides">
          {items.map((d, i) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={i === activeDot}
              aria-label={`Show ${d.name} template`}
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
            aria-label={playing ? "Pause template carousel" : "Play template carousel"}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            <span>{playing ? "Pause" : "Play"}</span>
          </button>
          <button
            type="button"
            className={v.carouselNavBtn}
            aria-label="Next template"
            onClick={() => step(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {preview && <Preview design={preview} profile={sample} close={() => setPreview(null)} />}
    </div>
  );
}
