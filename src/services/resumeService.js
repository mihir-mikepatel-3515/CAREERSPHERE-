
"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const KEY_PREFIX = "careersphere-resume-draft-";

function getKey() {
  const member = getCurrentMember();
  return member?.id ? `${KEY_PREFIX}${member.id}` : null;
}

export function getResumeDraft() {
  if (typeof window === "undefined") return null;

  const key = getKey();
  if (!key) return null;

  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export function saveResumeDraft(draft) {
  if (typeof window === "undefined") {
    return { success: false, message: "Browser storage unavailable." };
  }

  const key = getKey();

  if (!key) {
    return { success: false, message: "Please sign in first." };
  }

  try {
    const existing = getResumeDraft();

    const updated = {
      ...existing,
      ...draft,
      updatedAt: new Date().toISOString(),
      status: "DRAFT",
    };

    localStorage.setItem(key, JSON.stringify(updated));

    return { success: true, draft: updated };
  } catch {
    return {
      success: false,
      message: "Could not save the resume draft.",
    };
  }
}

export function deleteResumeDraft() {
  if (typeof window === "undefined") return false;

  const key = getKey();
  if (!key) return false;

  localStorage.removeItem(key);
  return true;
}
