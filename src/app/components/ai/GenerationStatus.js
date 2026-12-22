"use client";

import { useEffect, useState } from "react";
import styles from "./LocalAI.module.css";

export default function GenerationStatus() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const timers = new Set();
    function update({ detail }) {
      const other = (item) => item.controller !== detail.controller;
      setItems((list) => [...list.filter(other), detail]);
      if (detail.message) {
        const timer = setTimeout(() => {
          setItems((list) => list.filter(other));
          timers.delete(timer);
        }, 6000);
        timers.add(timer);
      }
    }
    window.addEventListener("career-generation", update);
    return () => {
      window.removeEventListener("career-generation", update);
      timers.forEach(clearTimeout);
    };
  }, []);
  if (!items.length) return null;
  return (
    <aside className={styles.status} role="status">
      {items.map(({ message, controller }, index) => (
        <div key={index} className={styles.panel}>
          {message || (
            <>
              <progress aria-label="Generating" /> Preparing draft…
              <button type="button" onClick={() => controller.abort()}>
                Cancel
              </button>
            </>
          )}
        </div>
      ))}
    </aside>
  );
}
