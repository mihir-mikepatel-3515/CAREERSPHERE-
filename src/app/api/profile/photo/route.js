import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const BUCKET = "profile-photos";
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;
const ALLOWED_MIME = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function extractOwnedObjectPath(urlOrPath, userId) {
  const raw = String(urlOrPath || "").trim();
  if (!raw) return "";
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = raw.indexOf(marker);
  const path = idx >= 0 ? decodeURIComponent(raw.slice(idx + marker.length).split("?")[0]) : raw;
  return path.startsWith(`${userId}/`) && !path.includes("..") ? path : "";
}

async function ensureBucket(admin) {
  const { data: existing } = await admin.storage.getBucket(BUCKET);
  if (existing) return;
  await admin.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: MAX_PHOTO_SIZE,
    allowedMimeTypes: Array.from(ALLOWED_MIME.keys()),
  });
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  const rateLimited = await enforceRateLimit(request, "profile-photo-upload", { userId: user?.id, limit: 20, windowSeconds: 600 });
  if (rateLimited) return rateLimited;

  if (!user) {
    return NextResponse.json({ success: false, message: "Please sign in to upload a profile photo." }, { status: 401 });
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ success: false, message: "Malformed upload request." }, { status: 400 });
  }

  const file = formData.get("photo");
  if (!file || typeof file.arrayBuffer !== "function") {
    return NextResponse.json({ success: false, message: "Please select an image file." }, { status: 400 });
  }

  const ext = ALLOWED_MIME.get(String(file.type || "").toLowerCase());
  if (!ext) {
    return NextResponse.json({ success: false, message: "Please upload a JPG, JPEG, PNG, or WebP image." }, { status: 415 });
  }

  if (file.size <= 0) {
    return NextResponse.json({ success: false, message: "The selected photo is empty." }, { status: 400 });
  }

  if (file.size > MAX_PHOTO_SIZE) {
    return NextResponse.json({ success: false, message: "Photo size must be 2 MB or less." }, { status: 413 });
  }

  const admin = createSupabaseAdminClient();
  await ensureBucket(admin);

  const objectPath = `${user.id}/${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(objectPath, buffer, {
    contentType: file.type,
    upsert: false,
  });

  if (uploadError) {
    return NextResponse.json({ success: false, message: "Unable to upload profile photo." }, { status: 500 });
  }

  const previousPath = extractOwnedObjectPath(formData.get("previousUrl"), user.id);
  if (previousPath && previousPath !== objectPath) {
    await admin.storage.from(BUCKET).remove([previousPath]).catch(() => {});
  }

  const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(objectPath);
  return NextResponse.json({ success: true, url: pub.publicUrl, path: objectPath });
}

export async function DELETE(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return NextResponse.json({ success: false, message: "Please sign in to remove a profile photo." }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const objectPath = extractOwnedObjectPath(body?.url, user.id);
  if (!objectPath) {
    return NextResponse.json({ success: true });
  }

  const admin = createSupabaseAdminClient();
  await admin.storage.from(BUCKET).remove([objectPath]).catch(() => {});
  return NextResponse.json({ success: true });
}
