"use client";

import { createContext, useContext } from "react";
import { defaults } from "@/lib/siteDefaults";

const Website = createContext(defaults);
export function WebsiteProvider({content,children}) {
  return <Website.Provider value={content || defaults}>{children}</Website.Provider>;
}
export function useWebsite() {
  return useContext(Website);
}
export function SiteNotice() {
  const {notice} = useWebsite();
  return notice ? <aside className="site-notice" aria-label="Website announcement">{notice}</aside> : null;
}
