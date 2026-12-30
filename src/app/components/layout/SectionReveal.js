"use client";

import { useEffect, useRef } from "react";
import styles from "./Support.module.css";

export default function SectionReveal({ as: Tag = "section", className = "", delay = 0, style, id, clientAnchor = false, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    // The streamed HTML can contain a hidden copy before the page mounts.
    if (clientAnchor) node.id = id;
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
  }, [clientAnchor, id]);
  const mergedStyle = delay ? { ...style, animationDelay: `${delay}ms` } : style;
  return <Tag {...props} id={clientAnchor ? undefined : id} ref={ref} style={mergedStyle} className={className} />;
}
