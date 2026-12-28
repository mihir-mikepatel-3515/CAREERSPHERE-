"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import {
  isWishlisted,
  toggleWishlist,
  WISHLIST_UPDATED_EVENT,
} from "@/services/wishlistService";
import { useToast } from "@/context/ToastContext";
import styles from "./WishlistHeartButton.module.css";

export default function WishlistHeartButton({
  itemType,
  itemId,
  title = "",
  subtitle = "",
  meta = {},
  overlay = false,
  className = "",
}) {
  const toast = useToast();
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => setActive(isWishlisted(itemType, itemId));
    sync();
    window.addEventListener(WISHLIST_UPDATED_EVENT, sync);
    window.addEventListener("careersphere-user-data-ready", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WISHLIST_UPDATED_EVENT, sync);
      window.removeEventListener("careersphere-user-data-ready", sync);
      window.removeEventListener("storage", sync);
    };
  }, [itemType, itemId]);

  async function handleClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const res = await toggleWishlist({ itemType, itemId, title, subtitle, meta });
      setActive(res.wishlisted);
    } catch (err) {
      toast?.error?.(err?.message || "Could not update Wishlist.");
    } finally {
      setBusy(false);
    }
  }

  const label = active ? "Remove from Wishlist" : "Add to Wishlist";

  return (
    <button
      type="button"
      className={[
        styles.heartBtn,
        active ? styles.heartBtnActive : "",
        overlay ? styles.overlayPos : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={`${label}${title ? `: ${title}` : ""}`}
      aria-pressed={active}
      title={label}
      disabled={busy}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.stopPropagation();
        }
      }}
    >
      <Heart size={15} fill={active ? "currentColor" : "none"} strokeWidth={2} />
    </button>
  );
}
