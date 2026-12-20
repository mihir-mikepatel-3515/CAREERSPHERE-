"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const CONSENT_COOKIE = "cs_cookie_consent";

function readConsent() {
  return document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${CONSENT_COOKIE}=`))?.split("=")[1] || "";
}

export default function CookieConsent() {
  const [choice, setChoice] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const current = readConsent();
      setChoice(current);
      setOpen(!current);
    });
    return () => { cancelled = true; };
  }, []);

  function saveChoice(nextChoice) {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_COOKIE}=${nextChoice}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    setChoice(nextChoice);
    setOpen(false);
  }

  if (choice === null && !open) return null;
  return open ? (
    <aside role="dialog" aria-label="Cookie and diagnostics preferences" aria-modal="false" style={{ position: "fixed", zIndex: 2000, inset: "auto 16px 16px", maxWidth: 620, marginLeft: "auto", padding: 18, border: "1px solid var(--border-subtle)", borderRadius: 14, background: "var(--bg-surface)", color: "var(--text-primary)", boxShadow: "0 12px 40px rgba(0,0,0,.18)" }}>
      <h2 style={{ margin: "0 0 7px", fontSize: 17 }}>Your privacy choices</h2>
      <p style={{ margin: "0 0 14px", color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.5 }}>
        CareerSphere uses necessary cookies for Supabase sign-in and security. Optional diagnostics help us find errors and are sent only if you accept them. <Link href="/privacy">Read our privacy policy</Link>.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="cs-primary-button" onClick={() => saveChoice("all")}>Accept optional diagnostics</button>
        <button type="button" className="cs-secondary-button" onClick={() => saveChoice("necessary")}>Necessary only</button>
      </div>
    </aside>
  ) : (
    <button type="button" className="cs-secondary-button" onClick={() => setOpen(true)} style={{ position: "fixed", zIndex: 1900, left: 12, bottom: 12, fontSize: 11 }} aria-label="Privacy settings · Change cookie and diagnostics preferences">
      Privacy settings
    </button>
  );
}
