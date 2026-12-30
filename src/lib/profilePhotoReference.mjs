export const PROFILE_PHOTO_BUCKET = "profile-photos";

export function ownedPhotoPath(reference, owner, storageOrigin) {
  if (typeof reference !== "string" || !owner) return "";
  const raw = reference.trim();
  let path = raw.startsWith("storage:") ? raw.slice(8) : raw;
  if (raw.startsWith("/api/profile/photo?")) {
    path = new URLSearchParams(raw.slice(raw.indexOf("?") + 1)).get("ref") || "";
  } else if (/^https?:\/\//i.test(raw)) {
    const url = URL.parse(raw);
    const origin = URL.parse(storageOrigin || "")?.origin;
    if (!url || url.origin !== origin || url.username || url.password) return "";
    path = url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/profile-photos\/(.+)$/)?.[1] || "";
    try { path = decodeURIComponent(path); } catch { return ""; }
  }
  const [folder, filename, ...rest] = path.split("/");
  return folder === owner && !rest.length && /^[\w.-]+$/.test(filename || "") &&
    !filename.includes("..") && filename !== "." ? path : "";
}

export function photoEndpoint(path) {
  return "/api/profile/photo?ref=" + encodeURIComponent(path);
}
