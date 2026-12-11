
"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const KEY_PREFIX = "careersphere-portfolio-draft-";

function getKey() {
  const member = getCurrentMember();
  return member?.id ? `${KEY_PREFIX}${member.id}` : null;
}

export function getPortfolioDraft() {
  if (typeof window === "undefined") return null;

  const key = getKey();
  if (!key) return null;

  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export function savePortfolioDraft(draft) {
  if (typeof window === "undefined") {
    return { success: false, message: "Browser storage unavailable." };
  }

  const key = getKey();

  if (!key) {
    return { success: false, message: "Please sign in first." };
  }

  try {
    const updated = {
      ...getPortfolioDraft(),
      ...draft,
      updatedAt: new Date().toISOString(),
      status: "DRAFT",
    };

    localStorage.setItem(key, JSON.stringify(updated));

    return { success: true, draft: updated };
  } catch {
    return {
      success: false,
      message: "Could not save the portfolio draft.",
    };
  }
}

export function deletePortfolioDraft() {
  if (typeof window === "undefined") return false;

  const key = getKey();
  if (!key) return false;

  localStorage.removeItem(key);
  return true;
}
