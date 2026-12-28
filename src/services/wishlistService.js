"use client";

import { getCurrentMember } from "@/lib/memberAuth";
import { confirmDocumentSave } from "@/lib/supabase/userDataSync";

const COLLECTION_PREFIX = "careersphere-wishlist-";
export const WISHLIST_UPDATED_EVENT = "careersphere-wishlist-updated";

function getMemberId() {
  try {
    const member = getCurrentMember();
    return member?.id ? String(member.id) : "";
  } catch {
    return "";
  }
}

function getCollectionKey(uid = getMemberId()) {
  return `${COLLECTION_PREFIX}${uid || "default"}`;
}

function emitWishlistUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WISHLIST_UPDATED_EVENT));
  }
}

export function listWishlist() {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(getCollectionKey()) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveWishlist(items, uid = getMemberId()) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(getCollectionKey(uid), JSON.stringify(items));
    emitWishlistUpdated();
    return true;
  } catch {
    return false;
  }
}

export function isWishlisted(itemType, itemId) {
  if (!itemType || !itemId) return false;
  const targetType = String(itemType);
  const targetId = String(itemId);
  return listWishlist().some(
    (entry) => entry.itemType === targetType && String(entry.itemId) === targetId
  );
}

export async function toggleWishlist({ itemType, itemId, title = "", subtitle = "", meta = {} }) {
  const uid = getMemberId();
  if (!uid) {
    throw new Error("Please sign in to save favourites to your Wishlist.");
  }
  const previous = listWishlist();
  const targetType = String(itemType);
  const targetId = String(itemId);
  const exists = previous.some(
    (entry) => entry.itemType === targetType && String(entry.itemId) === targetId
  );

  const next = exists
    ? previous.filter(
        (entry) => !(entry.itemType === targetType && String(entry.itemId) === targetId)
      )
    : [
        {
          id: `${targetType}:${targetId}`,
          itemType: targetType,
          itemId: targetId,
          title,
          subtitle,
          meta,
          createdAt: new Date().toISOString(),
        },
        ...previous,
      ];

  saveWishlist(next, uid);

  try {
    const synced = await confirmDocumentSave(uid, "wishlist");
    if (!synced) {
      throw new Error("Unable to save your Wishlist preference. Please check your connection.");
    }

    if (!exists && targetType === "job") {
      await fetch("/api/jobs/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: targetId }),
      }).catch(() => null);
    }

    return { wishlisted: !exists, items: next };
  } catch (err) {
    saveWishlist(previous, uid);
    throw err;
  }
}

export async function removeFromWishlist(itemType, itemId) {
  const uid = getMemberId();
  if (!uid) return { wishlisted: false, items: [] };
  const previous = listWishlist();
  const targetType = String(itemType);
  const targetId = String(itemId);
  const next = previous.filter(
    (entry) => !(entry.itemType === targetType && String(entry.itemId) === targetId)
  );
  if (next.length === previous.length) return { wishlisted: false, items: previous };
  saveWishlist(next, uid);
  const synced = await confirmDocumentSave(uid, "wishlist");
  if (!synced) {
    saveWishlist(previous, uid);
    throw new Error("Unable to update your Wishlist right now.");
  }
  return { wishlisted: false, items: next };
}
