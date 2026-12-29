"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const ONBOARDING_PREFIX = "careersphere-onboarding-";

export const DEFAULT_ONBOARDING_STATE = {
  onboarding_completed: false,
  onboarding_skipped: false,
  onboarding_current_step: 1,
  tour_completed: false,
  tour_skipped: false,
  tour_version: 1,
  hints_dismissed: [],
  preferred_template_id: "",
  resume_goal: "",
  target_job_role: "",
};

function getMemberKey(memberId) {
  const id = memberId || getCurrentMember()?.id || "guest";
  return `${ONBOARDING_PREFIX}${id}`;
}

export function readOnboardingState(memberId) {
  if (typeof window === "undefined") return { ...DEFAULT_ONBOARDING_STATE };
  try {
    const raw = window.localStorage.getItem(getMemberKey(memberId));
    if (!raw) return { ...DEFAULT_ONBOARDING_STATE };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_ONBOARDING_STATE, ...(parsed && typeof parsed === "object" ? parsed : {}) };
  } catch {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
}

export async function persistOnboardingState(patch, memberId) {
  const current = readOnboardingState(memberId);
  const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
  const key = getMemberKey(memberId);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  const member = getCurrentMember();
  if (member?.id && (memberId ? String(memberId) === String(member.id) : true)) {
    try {
      await fetch("/api/user-data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: next }),
      });
    } catch {
      // keep local fallback
    }
  }
  return next;
}

export function shouldAutoLaunchOnboarding({ state, progressPercentage = 0, hasDocs = false }) {
  if (!state) return false;
  if (state.onboarding_completed || state.onboarding_skipped) return false;
  if (progressPercentage > 0 || hasDocs) return false;
  return true;
}

const LOGIN_EVENT_PREFIX = "careersphere:login-event:";
const TOUR_SHOWN_PREFIX = "careersphere:tour-shown:";

export function getTourShownKey(userId, loginEventId) {
  return `${TOUR_SHOWN_PREFIX}${userId || "guest"}:${loginEventId || "session"}`;
}

export function recordLoginEvent(userId, explicitEventId = "") {
  if (typeof window === "undefined" || !userId) return "";
  const id = explicitEventId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    window.localStorage.setItem(`${LOGIN_EVENT_PREFIX}${userId}`, id);
  } catch {
    // ignore storage errors
  }
  return id;
}

export function getLoginEventId(userId, fallbackId = "") {
  if (typeof window === "undefined" || !userId) return fallbackId || "session";
  try {
    const stored = window.localStorage.getItem(`${LOGIN_EVENT_PREFIX}${userId}`);
    if (stored) return stored;
    if (fallbackId) {
      window.localStorage.setItem(`${LOGIN_EVENT_PREFIX}${userId}`, String(fallbackId));
      return String(fallbackId);
    }
    return "session";
  } catch {
    return fallbackId || "session";
  }
}

export function hasTourBeenShownForLogin(userId, loginEventId) {
  if (typeof window === "undefined" || !userId) return false;
  try {
    return window.localStorage.getItem(getTourShownKey(userId, loginEventId)) === "1";
  } catch {
    return false;
  }
}

export function markTourShownForLogin(userId, loginEventId) {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(getTourShownKey(userId, loginEventId), "1");
  } catch {
    // ignore storage errors
  }
}
