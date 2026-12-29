"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "motion/react";

const EASE_ROYAL = [0.22, 1, 0.36, 1];

export function MotionProvider({ children }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function MotionFadeIn({ children, className = "", delay = 0, y = 10 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: EASE_ROYAL }}
    >
      {children}
    </motion.div>
  );
}

export function MotionReveal({ children, className = "", delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.28, delay, ease: EASE_ROYAL }}
    >
      {children}
    </motion.div>
  );
}

export function MotionStaggerItem({ children, className = "", index = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(index * 0.03, 0.24), ease: EASE_ROYAL }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value = 0, suffix = "" }) {
  const numeric = Number(value) || 0;
  const [display, setDisplay] = useState(numeric);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 380;
    const from = 0;

    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (numeric - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numeric]);

  return (
    <span>
      {display}
      {suffix}
    </span>
  );
}

export function SkeletonBox({ height = 20, width = "100%", borderRadius = 10, style = {} }) {
  return (
    <div
      className="cs-skeleton-shimmer"
      aria-hidden="true"
      style={{ height, width, borderRadius, ...style }}
    />
  );
}
