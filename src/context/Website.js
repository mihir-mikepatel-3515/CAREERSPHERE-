"use client";

import { createContext, useContext } from "react";
import { defaults } from "@/lib/siteDefaults";
import { normalizeSpeechToText } from "@/lib/speech/registry.mjs";

const Website = createContext(defaults);
export function WebsiteProvider({content,children}) {
  const base = content || defaults;
  const merged = {
    ...base,
    speechToText: normalizeSpeechToText(base.speechToText),
  };
  return <Website.Provider value={merged}>{children}</Website.Provider>;
}
export function useWebsite() {
  return useContext(Website);
}
export function useSpeechToTextConfig() {
  const { speechToText } = useWebsite();
  return normalizeSpeechToText(speechToText);
}
export function SiteNotice() {
  const {notice} = useWebsite();
  return notice ? <aside className="site-notice" aria-label="Website announcement">{notice}</aside> : null;
}
