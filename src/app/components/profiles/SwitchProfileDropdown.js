"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Archive, Check, ChevronDown, Layers, Plus, Settings2 } from "lucide-react";
import s from "./Profiles.module.css";

function initials(name) {
  const parts = String(name || "CP").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "C") + (parts[1]?.[0] || parts[0]?.[1] || "P")).toUpperCase();
}

export default function SwitchProfileDropdown({ profiles = [], activeProfile, onSwitch, onCreateNew }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const available = profiles.filter((p) => p.status === "available");
  const others = available.filter((p) => p.id !== activeProfile?.id);

  return (
    <div ref={wrapRef} className={s.switchWrap}>
      <button
        type="button"
        className={s.headerBtn}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Layers size={15} aria-hidden="true" />
        <span className={s.switchName}>{activeProfile?.profileName || "Switch Profile"}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" aria-label="Switch career profile" className={s.dropdown}>
          {activeProfile && (
            <>
              <div className={s.dropLabel}>Current Profile</div>
              <div className={`${s.dropItem} ${s.dropItemActive}`}>
                <span className={`${s.avatar} ${s.avatarSm}`}>{initials(activeProfile.profileName)}</span>
                <div className={s.dropMeta}>
                  <strong>{activeProfile.profileName}</strong>
                  <small>{activeProfile.professionalTitle || "Career profile"} · {activeProfile.completionPercentage}%</small>
                </div>
                <Check size={16} color="var(--accent-primary)" aria-hidden="true" />
              </div>
            </>
          )}

          {others.length > 0 && (
            <>
              <div className={s.dropDivider} />
              <div className={s.dropLabel}>Other Profiles</div>
              {others.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="menuitem"
                  className={s.dropItem}
                  onClick={() => {
                    setOpen(false);
                    onSwitch?.(p.id);
                  }}
                >
                  <span className={`${s.avatar} ${s.avatarSm}`}>{initials(p.profileName)}</span>
                  <div className={s.dropMeta}>
                    <strong>{p.profileName}</strong>
                    <small>{p.professionalTitle || "Career profile"} · {p.completionPercentage}%</small>
                  </div>
                </button>
              ))}
            </>
          )}

          <div className={s.dropDivider} />
          <div className={s.dropLabel}>Quick Actions</div>
          <button
            type="button"
            role="menuitem"
            className={s.dropLink}
            onClick={() => {
              setOpen(false);
              onCreateNew?.();
            }}
          >
            <Plus size={15} aria-hidden="true" />
            Create New Profile
          </button>
          <Link href="/candidate/profiles" role="menuitem" className={s.dropLink} onClick={() => setOpen(false)}>
            <Settings2 size={15} aria-hidden="true" />
            Manage All Profiles
          </Link>
          <Link href="/candidate/profiles?filter=archived" role="menuitem" className={s.dropLink} onClick={() => setOpen(false)}>
            <Archive size={15} aria-hidden="true" />
            Archived Profiles
          </Link>
        </div>
      )}
    </div>
  );
}
