"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

export default function ThemeToggle({ className = "" }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Switch to Light Mode" : "Switch to Dark Mode";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={`cs-theme-toggle-btn cs-theme-switch ${isDark ? "is-dark" : "is-light"} ${className}`.trim()}
    >
      <span className="cs-theme-switch-icon cs-sun-icon" aria-hidden="true">
        <Sun size={12} />
      </span>
      <span className="cs-theme-switch-thumb" aria-hidden="true">
        {isDark ? <Moon size={11} /> : <Sun size={11} />}
      </span>
      <span className="cs-theme-switch-icon cs-moon-icon" aria-hidden="true">
        <Moon size={12} />
      </span>
    </button>
  );
}
