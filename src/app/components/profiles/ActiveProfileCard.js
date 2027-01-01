"use client";

import Link from "next/link";
import { Settings2 } from "lucide-react";
import s from "./Profiles.module.css";

function initials(name) {
  const parts = String(name || "CP").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "C") + (parts[1]?.[0] || parts[0]?.[1] || "P")).toUpperCase();
}

function fmtDate(val) {
  if (!val) return "Recently";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function ActiveProfileCard({ activeProfile, completionPercentage = 0 }) {
  if (!activeProfile) return null;
  const pct = Math.min(100, Math.max(0, Number(completionPercentage ?? activeProfile.completionPercentage) || 0));

  return (
    <section className={s.activeCard} aria-label="Active career profile">
      <div className={s.activeLeft}>
        <span className={s.avatar}>{initials(activeProfile.profileName)}</span>
        <div className={s.activeInfo}>
          <div className={s.activeTitleRow}>
            <strong>{activeProfile.profileName}</strong>
            <span className={s.activeBadge}>Active Profile</span>
          </div>
          <span className={s.activeSub}>
            {activeProfile.professionalTitle || "Add a professional headline"} · Updated {fmtDate(activeProfile.updatedAt)}
          </span>
          <div className={s.progressWrap}>
            <div className={s.progressTrack} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Active profile completion">
              <div className={s.progressFill} style={{ width: `${pct}%` }} />
            </div>
            <span className={s.progressPct}>{pct}%</span>
          </div>
        </div>
      </div>

      <div className={s.activeActions}>
        <Link href="/candidate/profiles" className={s.headerBtn}>
          <Settings2 size={15} aria-hidden="true" />
          Manage Profiles
        </Link>
      </div>
    </section>
  );
}
