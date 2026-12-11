"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const DRAFT_STORAGE_PREFIX = "careersphere-master-draft-";

function getDraftKey() {
  const member = getCurrentMember();

  if (!member?.id) return null;

  return `${DRAFT_STORAGE_PREFIX}${member.id}`;
}

// Do not put large inline image files into localStorage.
// Profile photos will be handled separately using IndexedDB.
function prepareDraftForStorage(value) {
  if (Array.isArray(value)) {
    return value.map(prepareDraftForStorage);
  }

  if (value && typeof value === "object") {
    const cleaned = {};

    Object.entries(value).forEach(([key, item]) => {
      if (
        key === "profilePhoto" &&
        typeof item === "string" &&
        item.startsWith("data:")
      ) {
        return;
      }

      cleaned[key] = prepareDraftForStorage(item);
    });

    return cleaned;
  }

  return value;
}

export function getProfileDraft() {
  if (typeof window === "undefined") return null;

  const key = getDraftKey();

  if (!key) return null;

  try {
    const savedDraft = localStorage.getItem(key);

    if (!savedDraft) return null;

    return JSON.parse(savedDraft);
  } catch (error) {
    console.error("Unable to restore profile draft:", error);
    return null;
  }
}

export function saveProfileDraft(draft) {
  if (typeof window === "undefined") {
    return {
      success: false,
      message: "Browser storage is unavailable.",
    };
  }

  const key = getDraftKey();

  if (!key) {
    return {
      success: false,
      message: "Please sign in to save your draft.",
    };
  }

  try {
    const safeDraft = prepareDraftForStorage({
      ...draft,
      updatedAt: new Date().toISOString(),
    });

    localStorage.setItem(key, JSON.stringify(safeDraft));

    return {
      success: true,
      updatedAt: safeDraft.updatedAt,
    };
  } catch (error) {
    console.error("Unable to save profile draft:", error);

    return {
      success: false,
      message:
        "Draft could not be saved. Your browser storage may be full.",
    };
  }
}

export function clearProfileDraft() {
  if (typeof window === "undefined") return false;

  const key = getDraftKey();

  if (!key) return false;

  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error("Unable to clear profile draft:", error);
    return false;
  }
}