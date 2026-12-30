"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_SPEECH_SETTINGS,
  normalizeSpeechSettings,
} from "@/lib/speech/speechSettings.mjs";

export const SPEECH_SETTINGS_UPDATED_EVENT = "careersphere:speech-settings-updated";

const SpeechSettingsContext = createContext({
  settings: DEFAULT_SPEECH_SETTINGS,
  loading: false,
  refresh: async () => {},
  applySettings: () => {},
});

export function SpeechSettingsProvider({ children, initialSettings }) {
  const [settings, setSettings] = useState(() =>
    initialSettings ? normalizeSpeechSettings(initialSettings) : DEFAULT_SPEECH_SETTINGS
  );
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (signal) => {
    setLoading(true);
    try {
      const response = await fetch("/api/speech/settings", {
        cache: "no-store",
        signal,
      });
      if (!response.ok) return;
      const data = await response.json();
      if (data?.settings) {
        setSettings(normalizeSpeechSettings(data.settings));
      }
    } catch {
      // Keep current/default settings so manual typing is never affected.
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  const applySettings = useCallback((nextSettings) => {
    setSettings(normalizeSpeechSettings(nextSettings));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/speech/settings", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings && !controller.signal.aborted) {
          setSettings(normalizeSpeechSettings(data.settings));
        }
      })
      .catch(() => {
        // Keep current/default settings so manual typing is never affected.
      });

    const handleUpdated = (event) => {
      if (event?.detail?.settings) {
        setSettings(normalizeSpeechSettings(event.detail.settings));
      } else {
        refresh();
      }
    };

    window.addEventListener(SPEECH_SETTINGS_UPDATED_EVENT, handleUpdated);
    return () => {
      controller.abort();
      window.removeEventListener(SPEECH_SETTINGS_UPDATED_EVENT, handleUpdated);
    };
  }, [refresh]);

  return (
    <SpeechSettingsContext.Provider value={{ settings, loading, refresh, applySettings }}>
      {children}
    </SpeechSettingsContext.Provider>
  );
}

export function useSpeechSettings() {
  return useContext(SpeechSettingsContext);
}
