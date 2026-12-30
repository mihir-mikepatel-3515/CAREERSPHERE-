"use client";

import { getCurrentMember } from "./memberAuth";
import { getResumeTemplateMeta } from "@/data/resumeTemplates";

// Published snapshots and print jobs carry image bytes, never an account URL.
export function documentPhoto(ref) {
  if (!ref || typeof ref !== "string") return "";
  if (/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(ref)) return ref;
  const owner = getCurrentMember()?.id;
  if (!owner) return "";
  if (ref.startsWith("idb:")) return ref;
  try {
    const url = new URL(ref);
    if (url.protocol === "https:" && /^(lh\d+\.googleusercontent\.com|avatars\.githubusercontent\.com)$/.test(url.hostname)) return url.href;
    const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    if (url.origin !== base.origin) return "";
    const path = url.pathname.match(/^\/storage\/v1\/object\/(public|sign)\/profile-photos\/([^/]+)\/([\w.-]+)$/);
    if (!path || path[2] !== owner) return "";
    // The upload API uses the public profile-photos bucket. Drop stale signed query strings.
    return base.origin + "/storage/v1/object/public/profile-photos/" + owner + "/" + path[3];
  } catch {
    return "";
  }
}

export function accountPhoto(profile) {
  const info=profile?.personalInfo || {};
  return documentPhoto(info.profilePhoto || info.profilePhotoUrl || info.photoUrl || getCurrentMember()?.accountPhoto);
}

export function resumePhoto(doc, profile) {
  const settings = doc.customization || {};
  if (settings.showPhoto === false || !getResumeTemplateMeta(doc.selectedTemplate).supportsPhoto) return "";
  return documentPhoto(settings.photoSource === "custom"
    ? doc.snapshot?.personalInfo?.profilePhoto
    : accountPhoto(profile));
}

// Refresh only the linked image, leaving document-specific text and edits intact.
export function watchAccountPhoto(owner, update) {
  function refresh(event) {
    if (!owner || owner !== getCurrentMember()?.id) return;
    if (event.type === "storage" && event.key !== "careersphere-profile-" + owner) return;
    update();
  }
  const events = ["storage", "careersphere-profile-updated", "careersphere-user-data-ready"];
  events.forEach(name => window.addEventListener(name, refresh));
  return () => events.forEach(name => window.removeEventListener(name, refresh));
}
