import {detectImageMime,extractOwnedPhotoPath,fetchAccountImage} from "@/lib/server/profileImage";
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

async function ensureBucket(admin) {
  const { data: existing } = await admin.storage.getBucket(BUCKET);
  if (existing) return;
  await admin.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: MAX_PHOTO_SIZE,
    allowedMimeTypes: Array.from(ALLOWED_MIME.keys()),
  });
}

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return NextResponse.json({ success: false, message: "Please sign in." }, { status: 401 });
  }
  if (new URL(request.url).searchParams.get("account")==="google") {
    const photo=await fetchAccountImage(user.accountPhoto);
    if (!photo) return NextResponse.json({message:"Google photo unavailable."},{status:404});
    return new Response(photo,{headers:{"Content-Type":detectImageMime(photo),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }
  const ref = new URL(request.url).searchParams.get("ref") || "";
  const objectPath = extractOwnedPhotoPath(ref, user.id);
  if (!objectPath) {
    return NextResponse.json({ success: false, message: "Photo not found." }, { status: 404 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).download(objectPath);
  if (error || !data) {
    return NextResponse.json({ success: false, message: "Photo not found." }, { status: 404 });
  }
  const buffer = Buffer.from(await data.arrayBuffer());
  const mime = detectImageMime(buffer) || "image/jpeg";
  return new Response(buffer, {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  const rateLimited = await enforceRateLimit(request, "profile-photo-upload", {
    userId: user?.id,
    limit: 20,
    windowSeconds: 600,
  });
  if (rateLimited) return rateLimited;

  if (!user) {
    return NextResponse.json(
      { success: false, message: "Please sign in to upload a profile photo." },
      { status: 401 }
    );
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

  if (file.size <= 0) {
    return NextResponse.json({ success: false, message: "The selected photo is empty." }, { status: 400 });
  }

  if (file.size > MAX_PHOTO_SIZE) {
    return NextResponse.json({ success: false, message: "Stored photo size must be 2 MB or less." }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  // Validate actual image magic bytes, not just filename or client-supplied MIME type.
  const verifiedMime = detectImageMime(buffer);
  const ext = verifiedMime ? ALLOWED_MIME.get(verifiedMime) : null;
  if (!verifiedMime || !ext) {
    return NextResponse.json(
      { success: false, message: "Please upload a valid JPG, JPEG, PNG, or WebP image." },
      { status: 415 }
    );
  }

  const admin = createSupabaseAdminClient();
  await ensureBucket(admin);

  // Versioned object path prevents stale cached images after replacement.
  const objectPath = `${user.id}/${randomUUID()}.${ext}`;
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(objectPath, buffer, {
    contentType: verifiedMime,
    upsert: false,
  });

  if (uploadError) {
    return NextResponse.json({ success: false, message: "Unable to upload profile photo." }, { status: 500 });
  }

  // Delete previous owned photo only after the new upload succeeds.
  const previousPath = extractOwnedPhotoPath(formData.get("previousUrl"), user.id);
  if (previousPath && previousPath !== objectPath) {
    await admin.storage.from(BUCKET).remove([previousPath]).catch(() => {});
  }

  const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(objectPath);
  return NextResponse.json({ success: true, url: pub.publicUrl, path: objectPath });
}

export async function DELETE(request) {
  const user = await getRequestSessionUser(request);
  if (!user) {
    return NextResponse.json(
      { success: false, message: "Please sign in to remove a profile photo." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const objectPath = extractOwnedPhotoPath(body?.url, user.id);
  if (!objectPath) {
    return NextResponse.json({ success: true });
  }

  const admin = createSupabaseAdminClient();
  await admin.storage.from(BUCKET).remove([objectPath]).catch(() => {});
  return NextResponse.json({ success: true });
}
