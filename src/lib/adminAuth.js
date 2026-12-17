"use client";

const ADMIN_SETTINGS_KEY = "careersphere-admin-settings";

export const DEFAULT_ADMIN_SETTINGS = {
  siteName: "CareerSphere",
  supportEmail: "support@careersphere.local",
  demoNoticeEnabled: true,
};

export function getAdminSettings() {
  if (typeof window === "undefined") return DEFAULT_ADMIN_SETTINGS;
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_SETTINGS_KEY) || "null");
    if (!saved || typeof saved !== "object") return DEFAULT_ADMIN_SETTINGS;
    return { ...DEFAULT_ADMIN_SETTINGS, ...saved };
  } catch {
    return DEFAULT_ADMIN_SETTINGS;
  }
}

export function saveAdminSettings(nextSettings) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(
      ADMIN_SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_ADMIN_SETTINGS, ...nextSettings })
    );
    return true;
  } catch {
    return false;
  }
}
