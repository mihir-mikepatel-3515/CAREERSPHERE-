"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import styles from "./RoyalSelect.module.css";

/**
 * Shared accessible custom dropdown matching the CareerSphere Royal design system.
 * Supports variant="pill" (34px row/toolbar) and variant="field" (44px full-width form input).
 */
export default function RoyalSelect({
  options = [],
  value = "",
  onChange,
  name,
  required = false,
  disabled = false,
  placeholder = "Select an option",
  ariaLabel,
  variant = "field",
  className = "",
}) {
  const normalized = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === "string" ? { value: opt, label: opt, dotColor: "" } : opt
      ),
    [options]
  );

  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 220 });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();

  const selectedOption = normalized.find((opt) => opt.value === value) || null;
  const selectedIdx = normalized.findIndex((opt) => opt.value === value);

  const positionMenu = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, 220);
    const maxHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < Math.min(maxHeight, normalized.length * 40 + 16) && rect.top > maxHeight;
    const top = openUp
      ? Math.max(8, rect.top - Math.min(maxHeight, normalized.length * 40 + 16) - 6)
      : rect.bottom + 6;
    const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
    setMenuPos({ top, left, width: Math.min(width, 320, window.innerWidth - 24) });
  }, [normalized.length]);

  useEffect(() => {
    if (!open) return undefined;
    positionMenu();
    const onResize = () => positionMenu();
    const onScroll = () => positionMenu();
    const onPointerDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, positionMenu]);

  function selectValue(nextValue) {
    setOpen(false);
    onChange?.(nextValue);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (disabled) return;
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setActiveIdx(selectedIdx >= 0 ? selectedIdx : 0);
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIdx((prev) => (prev + 1) % Math.max(1, normalized.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIdx((prev) => (prev - 1 + normalized.length) % Math.max(1, normalized.length));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const target = normalized[activeIdx];
      if (target) selectValue(target.value);
    }
  }

  const chevronSize = variant === "pill" ? 14 : 16;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} required={required} />}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        className={`${styles.trigger} ${variant === "pill" ? styles.pill : styles.field} ${className}`}
        onClick={() => {
          if (disabled) return;
          if (!open) setActiveIdx(selectedIdx >= 0 ? selectedIdx : 0);
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
      >
        <span className={`${styles.labelWrap} ${!selectedOption ? styles.placeholder : ""}`}>
          {selectedOption?.dotColor && (
            <span
              className={styles.dot}
              style={{ background: selectedOption.dotColor }}
              aria-hidden="true"
            />
          )}
          <span>{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <ChevronDown
          size={chevronSize}
          aria-hidden="true"
          className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            className={styles.menu}
            style={{ top: menuPos.top, left: menuPos.left, minWidth: menuPos.width }}
            onKeyDown={handleKeyDown}
          >
            {normalized.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`${styles.option} ${isActive ? styles.optionActive : ""} ${
                    isSelected ? styles.optionSelected : ""
                  }`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => selectValue(opt.value)}
                >
                  <span className={styles.labelWrap}>
                    {opt.dotColor && (
                      <span
                        className={styles.dot}
                        style={{ background: opt.dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{opt.label}</span>
                  </span>
                  {isSelected && <Check size={14} className={styles.check} aria-hidden="true" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
