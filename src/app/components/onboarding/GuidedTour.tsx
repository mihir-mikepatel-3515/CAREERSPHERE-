"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { TourGuideClient } from "@sjmc11/tourguidejs";
import styles from "./Onboarding.module.css";
import tourStyles from "./GuidedTour.module.css";

const SAMPLE_CAREER_TEXT =
  "My name is Rahul Patel. I completed my B.Tech in Computer Engineering in 2022. I have two years of experience as a Full Stack Developer. I work with React, Next.js, TypeScript, Node.js, and Supabase. I have developed e-commerce websites and management dashboards. I am looking for Full Stack Developer opportunities in Gujarat.";

const TOUR_STEPS = [
  {
    id: "profile",
    selector: '[data-tour="master-profile"]',
    title: "Master Profile",
    description:
      "Complete core details (Personal Information, Professional Headline, Professional Summary, Work Experience, Education) to hit 20%.",
  },
  {
    id: "ai-entry",
    selector: '[data-tour="ai-composer"]',
    title: "AI Quick Entry / Upload Resume",
    description:
      "Paste your background or upload an existing resume to reach 20% quickly. Review and approve extracted data before saving.",
  },
  {
    id: "resume",
    selector: '[data-tour="career-kit-resume"]',
    title: "Resume Builder",
    gateBadge: true,
    description:
      "Build ATS-friendly and modern resumes synced directly from your Master Profile, with PDF and Word (.docx) exports.",
  },
  {
    id: "cover",
    selector: '[data-tour="career-kit-cover"]',
    title: "Cover Letters",
    gateBadge: true,
    description:
      "Generate tailored cover letters aligned with your Master Profile and target roles.",
  },
  {
    id: "portfolio",
    selector: '[data-tour="career-kit-portfolio"]',
    title: "Online Portfolio",
    gateBadge: true,
    description:
      "Publish a shareable live portfolio website or export a self-contained offline HTML portfolio.",
  },
  {
    id: "jobs",
    selector: '[data-tour="career-kit-jobs"]',
    title: "Jobs",
    description:
      "Discover roles matched to your Master Profile with match scores and staleness indicators once ready.",
  },
];

const MODAL_SELECTOR = 'dialog[open], [role="dialog"][aria-modal="true"]';
const EDGE = 12;
const GAP = 16;

type TourProps = {
  open: boolean;
  progressPercentage?: number;
  onClose: () => void;
  onComplete: () => void;
  onSkip: () => void;
};

type Bounds = Pick<DOMRect, "top" | "right" | "bottom" | "left">;
type Position = { x: number; y: number; side: "left" | "right" | "top" | "bottom" };

function viewportBounds(): Bounds {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  return { left, top, right: left + (viewport?.width ?? window.innerWidth), bottom: top + (viewport?.height ?? window.innerHeight) };
}

function getPlacement(target: Bounds, screen: Bounds, width: number, height: number): Position | undefined {
  const left = Math.max(screen.left + EDGE, Math.min(target.left, screen.right - EDGE - width));
  const top = Math.max(screen.top + EDGE, Math.min(target.top, screen.bottom - EDGE - height));
  const candidates: Position[] = [
    { side: "right", x: target.right + GAP, y: top },
    { side: "left", x: target.left - width - GAP, y: top },
    { side: "bottom", x: left, y: target.bottom + GAP },
    { side: "top", x: left, y: target.top - height - GAP },
  ];
  return candidates.find(({ x, y }) => x >= screen.left + EDGE && y >= screen.top + EDGE &&
    x + width <= screen.right - EDGE && y + height <= screen.bottom - EDGE);
}

function setPixels(element: HTMLElement, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) {
    const pixels = `${Math.round(value)}px`;
    if (element.style.getPropertyValue(key) !== pixels) element.style.setProperty(key, pixels);
  }
}

function scrollToTarget(target: Element) {
  const anchor = target.matches(TOUR_STEPS[1].selector)
    ? target.querySelector('textarea[aria-label="Career information"]') ?? target
    : target;
  anchor.scrollIntoView({
    block: "center",
    inline: "nearest",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

export default function GuidedTour({ open, progressPercentage = 0, onClose, onComplete, onSkip }: TourProps) {
  const guideRef = useRef<TourGuideClient | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigationPending = useRef(false);
  const startingFocus = useRef<HTMLElement | null>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [moving, setMoving] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progress = Math.round(progressPercentage);
  const unlocked = progressPercentage >= 20;

  function close(outcome: "close" | "skip" | "finish") {
    if (outcome === "skip") onSkip();
    if (outcome === "finish") onComplete();
    onClose();

    requestAnimationFrame(() => {
      if (outcome === "finish") {
        const target = document.querySelector<HTMLElement>(TOUR_STEPS[0].selector);
        if (target) {
          scrollToTarget(target);
          const control = target.querySelector<HTMLElement>('a[href], button:not([disabled])');
          control?.focus({ preventScroll: true });
          if (control) return;
        }
      }
      const opener = startingFocus.current;
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>('[data-dashboard-tour-trigger]')?.focus({ preventScroll: true });
    });
  }

  const onEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.key !== "Escape" || event.isComposing || document.querySelector(MODAL_SELECTOR)) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"], [aria-expanded="true"], [role="listbox"]')) return;
    close("close");
  });

  useEffect(() => {
    if (!open) return;
    let disposed = false;
    let guide: TourGuideClient | undefined;
    function detach() {
      guide?.dialog.remove();
      guide?.backdrop.remove();
    }
    startingFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    async function initialise() {
      const { TourGuideClient } = await import("@sjmc11/tourguidejs");
      if (disposed) return;
      const content = document.createElement("div");
      guide = new TourGuideClient({
        backdropClass: tourStyles.spotlight,
        dialogClass: tourStyles.dialog,
        dialogZ: 1402,
        targetPadding: 8,
        dialogAnimate: false,
        activeStepInteraction: false,
        autoScroll: false,
        keyboardControls: false,
        exitOnEscape: false,
        exitOnClickOutside: false,
        completeOnFinish: false,
        showButtons: false,
        closeButton: false,
        showStepDots: false,
        showStepProgress: false,
      });
      // CareerSphere owns the presentation and listeners. TourGuide owns the ordered steps and spotlight.
      guide.tourSteps = TOUR_STEPS.map(({ selector }) => ({
        target: document.querySelector(selector) ?? document.body,
        content,
        fixed: true,
        propagateEvents: true,
      }));
      guideRef.current = guide;

      // The package mounts its dialog asynchronously from its constructor.
      await new Promise(requestAnimationFrame);
      if (disposed) {
        detach();
        return;
      }
      await guide.visitStep(0);
      if (!disposed) setMount(content);
    }

    void initialise().catch(() => {
      detach();
      if (!disposed) setUnavailable(true);
    });
    window.addEventListener("keydown", onKeyDown);
    function onKeyDown(event: KeyboardEvent) { onEscape(event); }

    return () => {
      disposed = true;
      guideRef.current = null;
      window.removeEventListener("keydown", onKeyDown);
      detach();
    };
  }, [open]);

  useEffect(() => {
    const guide = guideRef.current;
    const card = cardRef.current;
    if (!mount || !guide || !card) return;
    const target = document.querySelector(step.selector);
    const workspace = (target ?? document.querySelector(TOUR_STEPS[1].selector))?.closest("main");
    let frame = 0;
    let docked = false;

    function position() {
      frame = 0;
      if (!guide || !card) return;
      const suspended = Boolean(document.querySelector(MODAL_SELECTOR));
      guide.dialog.toggleAttribute("data-tour-suspended", suspended);
      guide.backdrop.toggleAttribute("data-tour-suspended", suspended);
      if (suspended) return;

      const screen = viewportBounds();
      const workspaceRect = workspace?.getBoundingClientRect() ?? screen;
      const rect = target?.getBoundingClientRect();
      const clipped = rect && {
        top: Math.max(rect.top, workspaceRect.top, screen.top),
        left: Math.max(rect.left, workspaceRect.left, screen.left),
        right: Math.min(rect.right, workspaceRect.right, screen.right),
        bottom: Math.min(rect.bottom, workspaceRect.bottom, screen.bottom),
      };
      const visible = clipped && clipped.right > clipped.left && clipped.bottom > clipped.top;
      guide.backdrop.toggleAttribute("data-tour-ready", Boolean(visible));
      if (visible) {
        setPixels(guide.backdrop, {
          "--tour-x": clipped.left - 4, "--tour-y": clipped.top - 4,
          "--tour-w": clipped.right - clipped.left + 8, "--tour-h": clipped.bottom - clipped.top + 8,
        });
      }

      const width = Math.min(340, screen.right - screen.left - EDGE * 2);
      const maxHeight = Math.min(320, (screen.bottom - screen.top) * 0.42);
      setPixels(guide.dialog, { "--tour-card-width": width, "--tour-card-height": maxHeight });
      const height = card.offsetHeight;
      const placement = !docked && screen.right - screen.left >= 768 && visible
        ? getPlacement(clipped, screen, width, height)
        : undefined;
      docked = !placement;
      if (docked) {
        workspace?.classList.add(tourStyles.dockedWorkspace);
        if (workspace) setPixels(workspace, { "--tour-dock-space": height + 2 * EDGE });
      }
      setPixels(guide.dialog, {
        "--tour-x": placement?.x ?? screen.right - width - EDGE,
        "--tour-y": placement?.y ?? screen.bottom - height - EDGE,
      });
      guide.dialog.dataset.tourSide = placement?.side ?? "dock";
      guide.dialog.setAttribute("data-tour-ready", "");
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(position);
    }
    function resize() {
      docked = false;
      workspace?.classList.remove(tourStyles.dockedWorkspace);
      schedule();
    }

    position();
    if (target) scrollToTarget(target);
    headingRef.current?.focus({ preventScroll: true });

    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(card);
    if (target) resizeObserver.observe(target);
    const observer = new MutationObserver((records) => {
      if (records.some(({ target: changed }) => !guide.dialog.contains(changed) && changed !== guide.backdrop)) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "aria-modal"] });
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("scroll", schedule);
      workspace?.classList.remove(tourStyles.dockedWorkspace);
      workspace?.style.removeProperty("--tour-dock-space");
    };
  }, [mount, step]);

  async function visit(index: number) {
    const guide = guideRef.current;
    if (!guide || navigationPending.current) return;
    navigationPending.current = true;
    setMoving(true);
    const next = guide.tourSteps[index];
    next.target = document.querySelector(TOUR_STEPS[index].selector) ?? document.body;
    try {
      await guide.visitStep(index);
      if (guideRef.current === guide) setStepIndex(index);
    } catch {
      if (guideRef.current === guide) {
        guide.dialog.remove();
        guide.backdrop.remove();
        setMount(null);
        setUnavailable(true);
      }
    } finally {
      navigationPending.current = false;
      if (guideRef.current === guide) setMoving(false);
    }
  }

  function fillSampleInComposer() {
    const textarea = document.querySelector<HTMLTextAreaElement>('#ai-composer-section textarea[aria-label="Career information"]');
    if (!textarea) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    setter?.call(textarea, [textarea.value.trimEnd(), SAMPLE_CAREER_TEXT].filter(Boolean).join("\n"));
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.focus();
  }

  if (!open) return null;
  if (unavailable) {
    return <div role="status" className={tourStyles.fallback}>
      Guided Tour is temporarily unavailable. <button type="button" onClick={() => close("close")}>Close</button>
    </div>;
  }
  if (!mount) return null;

  return createPortal(
    <div ref={cardRef} className={tourStyles.card} role="dialog" aria-labelledby="dashboard-tour-title">
      <div className={tourStyles.topRow}>
        <span key={stepIndex} className={`${styles.stepPill} ${tourStyles.counter}`}>{stepIndex + 1} / {TOUR_STEPS.length}</span>
        <div className={tourStyles.topActions}>
          {stepIndex>0 && <button type="button" className={styles.skipBtn} disabled={moving}
            onClick={() => void visit(0)}>Restart Tour</button>}
          <button type="button" className={styles.skipBtn} onClick={() => close("skip")}>Skip Tour</button>
          <button type="button" className={tourStyles.close} aria-label="Close Guided Tour" onClick={() => close("close")}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className={tourStyles.progress} role="progressbar" aria-label="Guided tour progress"
        aria-valuemin={0} aria-valuemax={TOUR_STEPS.length} aria-valuenow={stepIndex + 1}>
        <span style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }} />
      </div>
      <div key={step.id} className={tourStyles.stepContent}>
        <h3 ref={headingRef} id="dashboard-tour-title" tabIndex={-1}>{step.title}</h3>
        <p>{step.description}</p>
        {!unlocked && (
          <p className={tourStyles.profileProgress}>
            <strong>Profile: {progress}% / 20% required.</strong>{" "}
            Add {Math.max(0, 20 - progress)}% to unlock Resume Builder, Cover Letters &amp; Online Portfolio.
          </p>
        )}
        {step.gateBadge && <span className={styles.stepPill}>{unlocked ? "Unlocked" : "Locked until 20%"}</span>}
        {step.id === "ai-entry" && (
          <>
            <button type="button" className={styles.secondaryBtn} onClick={fillSampleInComposer}>
              Use Sample Career Text
            </button>
            <small>Sample data is saved only after extraction and approval.</small>
          </>
        )}
      </div>
      <div className={tourStyles.navigation}>
        <button type="button" className={styles.secondaryBtn} disabled={stepIndex === 0 || moving}
          onClick={() => void visit(stepIndex - 1)}>Previous</button>
        <button type="button" className={styles.primaryBtn} disabled={moving}
          onClick={() => isLast ? close("finish") : void visit(stepIndex + 1)}>
          {isLast ? "Finish" : "Next →"}
        </button>
      </div>
    </div>,
    mount,
  );
}
