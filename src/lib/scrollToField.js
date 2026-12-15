"use client";

/**
 * Smoothly scrolls the nearest scrollable container (modal, workspace pane, or window)
 * to a target element or selector and focuses the first interactive form control inside it.
 */
export function scrollAndFocusTarget(target, options = {}) {
  if (typeof window === "undefined" || !target) return;

  const {
    block = "nearest",
    focusFirstInput = true,
    highlight = true,
  } = options;

  window.requestAnimationFrame(() => {
    const el =
      typeof target === "string" ? document.querySelector(target) : target;

    if (!el || typeof el.scrollIntoView !== "function") return;

    el.scrollIntoView({ behavior: "smooth", block });

    if (highlight) {
      el.classList.remove("cs-focus-pulse");
      // Force reflow so rapid clicks re-trigger highlight animation cleanly
      void el.offsetWidth;
      el.classList.add("cs-focus-pulse");
      window.setTimeout(() => {
        el.classList.remove("cs-focus-pulse");
      }, 900);
    }

    if (focusFirstInput) {
      const control = el.matches("input, textarea, select")
        ? el
        : el.querySelector(
            "input:not([type='hidden']):not([disabled]), textarea:not([disabled]), select:not([disabled])"
          );

      if (control && typeof control.focus === "function") {
        window.setTimeout(() => {
          try {
            control.focus({ preventScroll: true });
          } catch {
            control.focus();
          }
        }, 120);
      }
    }
  });
}
