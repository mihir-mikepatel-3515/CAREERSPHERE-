"use client";

import { useEffect, useRef } from "react";
import styles from "./Support.module.css";

export default function SectionReveal({ as: Tag = "section", className = "", delay = 0, style, id, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (node.id && window.location.hash === "#" + node.id) {
      node.scrollIntoView({block:"start",behavior:"instant"});
    }
    if (!window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      node.classList.add(styles.reveal);
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [id]);
  const mergedStyle = delay ? { ...style, animationDelay: `${delay}ms` } : style;
  return <Tag {...props} id={id} ref={ref} style={mergedStyle} className={className} />;
}
