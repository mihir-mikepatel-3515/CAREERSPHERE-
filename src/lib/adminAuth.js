"use client";

const ADMIN_SESSION_KEY = "careersphere-admin-session";
const ADMIN_SETTINGS_KEY = "careersphere-admin-settings";

export const DEMO_ADMIN_EMAIL = "admin@careersphere.local";
export const DEMO_ADMIN_PASSCODE = "CareerSphereAdmin2026";

export const DEFAULT_ADMIN_SETTINGS = {
  siteName: "CareerSphere",
  supportEmail: "support@careersphere.local",
  resumeUnlockThreshold: 60,
  portfolioUnlockThreshold: 80,
  demoNoticeEnabled: true,
};

export function getAdminSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || "null");
    if (!raw?.email) return null;
    return raw;
  } catch {
    return null;
  }
}

export function createAdminSession(email) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    ADMIN_SESSION_KEY,
    JSON.stringify({
      email: String(email || DEMO_ADMIN_EMAIL).trim(),
      role: "Administrator",
      loggedInAt: new Date().toISOString(),
    })
  );
}

export function logoutAdmin() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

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
