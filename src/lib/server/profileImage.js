const BUCKET = "profile-photos";
export function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function extractOwnedPhotoPath(urlOrPath, userId) {
  const raw = String(urlOrPath || "").trim();
  if (!raw || !userId) return "";
  let path = raw;
  for (const kind of ["public", "sign", "authenticated"]) {
    const marker = `/storage/v1/object/${kind}/${BUCKET}/`;
    const idx = raw.indexOf(marker);
    if (idx >= 0) {
      try { path = decodeURIComponent(raw.slice(idx + marker.length).split("?")[0]); } catch { return ""; }
      break;
    }
  }
  if (path.startsWith("storage:")) path = path.slice(8);
  if (!path.startsWith(`${userId}/`) || path.includes("..") || path.includes("\\")) {
    return "";
  }
  return path;
}


export async function fetchAccountImage(url) {
  if (!/^https:\/\/lh\d+\.googleusercontent\.com\/[a-zA-Z0-9_./=-]+$/.test(url)) return null;
  try {
    const res=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
    if (!res.ok || Number(res.headers.get("content-length"))>5242880) return null;
    const bytes=Buffer.from(await res.arrayBuffer());
    return bytes.length<=5242880 && detectImageMime(bytes) ? bytes : null;
  } catch { return null; }
}
