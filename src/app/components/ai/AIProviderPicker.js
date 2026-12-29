"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import s from "./AIProviderPicker.module.css";

/**
 * Sleek custom pill dropdown for selecting an AI provider or model.
 * Supports keyboard navigation (ArrowUp/ArrowDown/Enter/Escape),
 * click-outside closing, and automatic upward/downward viewport flipping.
 */
export default function AIProviderPicker({
  options = [],
  value = "",
  onChange,
  disabled = false,
  ariaLabel = "AI Provider",
  headerLabel = "AI Provider",
  placeholder = "Auto AI (Recommended)",
}) {
  const [open, setOpen] = useState(false);
  const [flipUp, setFlipUp] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, bottom: 0, left: 0 });
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();

  const selectedOption =
    options.find((opt) => opt.id === value) ||
    options[0] || { id: "", label: placeholder, status: "connected", badge: "Auto" };

  useEffect(() => {
    if (!open) return;
    const handleDocMouseDown = (e) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };
    const handleDocKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleViewportChange = () => setOpen(false);
    document.addEventListener("mousedown", handleDocMouseDown);
    document.addEventListener("keydown", handleDocKeyDown);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      document.removeEventListener("mousedown", handleDocMouseDown);
      document.removeEventListener("keydown", handleDocKeyDown);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open]);

  function openMenu() {
    if (disabled || !options.length) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const shouldFlipUp = spaceBelow < 260 && spaceAbove > spaceBelow;
      setFlipUp(shouldFlipUp);
      setMenuPos({
        left: Math.min(rect.left, Math.max(12, window.innerWidth - 270)),
        top: rect.bottom + 6,
        bottom: window.innerHeight - rect.top + 6,
      });
    }
    const activeIdx = options.findIndex((o) => o.id === value && !o.disabled);
    setHighlightedIdx(activeIdx >= 0 ? activeIdx : options.findIndex((o) => !o.disabled));
    setOpen(true);
  }

  function handleSelect(option) {
    if (!option || option.disabled) return;
    setOpen(false);
    onChange?.(option.id);
  }

  function moveHighlight(delta) {
    if (!options.length) return;
    let idx = highlightedIdx;
    for (let step = 0; step < options.length; step += 1) {
      idx = (idx + delta + options.length) % options.length;
      if (!options[idx]?.disabled) {
        setHighlightedIdx(idx);
        return;
      }
    }
  }

  function handleTriggerKeyDown(e) {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openMenu();
      else moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openMenu();
      else moveHighlight(-1);
    } else if (e.key === "Enter" || e.key === " ") {
      if (open && highlightedIdx >= 0 && options[highlightedIdx] && !options[highlightedIdx].disabled) {
        e.preventDefault();
        handleSelect(options[highlightedIdx]);
      } else if (!open) {
        e.preventDefault();
        openMenu();
      }
    }
  }

  function dotClass(status) {
    if (status === "muted") return s.dotMuted;
    if (status === "limited") return s.dotLimited;
    return s.dotConnected;
  }

  return (
    <div ref={wrapRef} className={s.pickerWrap}>
      <button
        ref={triggerRef}
        type="button"
        data-composer-btn="true"
        className={s.pickerTrigger}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <Sparkles size={14} className={s.triggerIcon} aria-hidden="true" />
        <span
          className={`${s.statusDot} ${dotClass(selectedOption.status)}`}
          aria-hidden="true"
        />
        <span className={s.triggerLabel}>{selectedOption.label}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`${s.chevron} ${open ? s.chevronOpen : ""}`}
          aria-hidden="true"
        />
      </button>

      {open &&
        (typeof document !== "undefined"
          ? createPortal(
              <div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel}
                className={`${s.popover} ${flipUp ? s.popoverUp : s.popoverDown}`}
                style={{
                  left: menuPos.left,
                  ...(flipUp ? { bottom: menuPos.bottom } : { top: menuPos.top }),
                }}
              >
                {headerLabel && <div className={s.menuHeader}>{headerLabel}</div>}
                {options.map((option, idx) => {
                  const isSelected = option.id === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={option.id || `opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={Boolean(option.disabled)}
                      className={`${s.optionRow} ${isHighlighted ? s.optionRowActive : ""}`}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(option)}
                    >
                      <span className={s.optionLeft}>
                        <span
                          className={`${s.statusDot} ${dotClass(option.status)}`}
                          aria-hidden="true"
                        />
                        <span className={s.optionName}>{option.label}</span>
                      </span>
                      <span className={s.optionRight}>
                        {option.badge && (
                          <span
                            className={`${s.badge} ${
                              option.badge === "Auto" || option.badge === "Free" ? s.badgeAccent : ""
                            }`}
                          >
                            {option.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Check size={14} strokeWidth={2.4} className={s.checkIcon} aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>,
              document.body
            )
          : null)}
    </div>
  );
}
