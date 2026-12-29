"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PortfolioPreview from "./PortfolioPreview";
import { getPortfolioTemplateMeta } from "@/data/portfolioTemplates";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "@/data/portfolioPreviewSample";
import styles from "./PortfolioPreviewCard.module.css";

const REFERENCE_WIDTH = 1200;

export default function PortfolioPreviewCard({
  templateId,
  profile = null,
  customizations = {},
  href,
  onClick,
  selected = false,
  eager = false,
  className = "",
  ariaLabel,
}) {
  const router = useRouter();
  const meta = getPortfolioTemplateMeta(templateId);
  const viewportRef = useRef(null);
  const [scale, setScale] = useState(0.28);
  const [visible, setVisible] = useState(eager);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / REFERENCE_WIDTH);
      }
    };
    updateScale();

    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (eager || visible) return undefined;
    const el = viewportRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager, visible]);

  const effectiveProfile =
    profile && (profile.personalInfo?.fullName || profile.projects?.length)
      ? profile
      : NEUTRAL_PORTFOLIO_PREVIEW_PROFILE;

  const content = (
    <>
      <div className={styles.browserBar} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div ref={viewportRef} className={styles.viewport} inert aria-hidden="true">
        {visible ? (
          <div
            className={styles.scaler}
            style={{ transform: `scale(${scale})` }}
          >
            <PortfolioPreview
              profile={effectiveProfile}
              template={meta.id}
              customizations={{
                ...customizations,
                themeMode: "default",
                accentColor: "",
              }}
              isMiniature
            />
          </div>
        ) : (
          <div className={styles.placeholder} />
        )}
      </div>
      <span className={styles.pill}>{meta.name}</span>
    </>
  );

  const cardClasses = [styles.card, selected ? styles.selected : "", className]
    .filter(Boolean)
    .join(" ");

  if (href) {
    return (
      <article
        role="link"
        tabIndex={0}
        className={cardClasses}
        aria-label={ariaLabel || `Use ${meta.name} portfolio template`}
        onClick={() => router.push(href)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            router.push(href);
          }
        }}
      >
        {content}
      </article>
    );
  }

  return (
    <button
      type="button"
      className={cardClasses}
      onClick={onClick}
      aria-label={ariaLabel || `Select ${meta.name} portfolio template`}
    >
      {content}
    </button>
  );
}
