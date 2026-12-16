"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const THEME_STORAGE_KEY = "cs_theme";
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState("light");

  useEffect(() => {
    let preferred = "light";
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        preferred = saved;
      }
    } catch {
      preferred = "light";
    }
    queueMicrotask(() => setThemeState(preferred));
    document.documentElement.setAttribute("data-theme", preferred);
    document.documentElement.style.colorScheme = preferred;
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const valid = nextTheme === "dark" ? "dark" : "light";
    setThemeState(valid);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", valid);
      document.documentElement.style.colorScheme = valid;
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Ignore storage errors cleanly
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === "dark",
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return (
    useContext(ThemeContext) || {
      theme: "light",
      isDark: false,
      setTheme: () => {},
      toggleTheme: () => {},
    }
  );
}
