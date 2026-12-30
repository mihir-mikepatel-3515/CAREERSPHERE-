"use client";

import { ownedPhotoPath, photoEndpoint } from "./profilePhotoReference.mjs";
import { getCurrentMember } from "./memberAuth";
import { getResumeTemplateMeta } from "@/data/resumeTemplates";

// Published snapshots and print jobs carry image bytes, never an account URL.
export function documentPhoto(ref) {
  if (!ref || typeof ref !== "string") return "";
  if (/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(ref)) return ref;
  const owner = getCurrentMember()?.id;
  if (!owner) return "";
  if (ref.startsWith("idb:")) return ref;
  const path = ownedPhotoPath(ref, owner, process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (path) return photoEndpoint(path);
  const url = URL.parse(ref);
  return url?.protocol === "https:" && /^(lh\d+\.googleusercontent\.com|avatars\.githubusercontent\.com)$/.test(url.hostname) ? url.href : "";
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
