
"use client";

import { getCurrentMember } from "./memberAuth";

const DATABASE_NAME = "careersphere-media";
const DATABASE_VERSION = 1;
const PHOTO_STORE = "profilePhotos";

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function openPhotoDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = window.indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(PHOTO_STORE)) {
        database.createObjectStore(PHOTO_STORE, {
          keyPath: "id",
        });
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };

    request.onerror = () => {
      reject(
        request.error ||
          new Error("Unable to open photo storage.")
      );
    };

    request.onblocked = () => {
      console.warn("Photo database upgrade is blocked.");
    };
  });
}

function createPhotoId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `photo-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

function validatePhoto(file) {
  if (!file) {
    throw new Error("Please select a photo.");
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Please upload a JPG, JPEG, PNG or WebP image.");
  }

  if (file.size > MAX_PHOTO_SIZE) {
    throw new Error("Photo size must be 5 MB or less.");
  }

  if (file.size === 0) {
    throw new Error("The selected photo is empty.");
  }
}

export async function saveProfilePhoto(file, previousReference = "") {
  validatePhoto(file);

  const formData = new FormData();
  // The storage migration caps objects at 2 MiB. Keep smaller originals intact.
  if (file.size > 2*1024*1024) {
    const image=await createImageBitmap(file);
    try {
      const scale=Math.min(1,1280/Math.max(image.width,image.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      const context=canvas.getContext("2d");
      context.fillStyle="#fff";
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      const compressed=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.9));
      if (!compressed || compressed.size>2*1024*1024) throw Error("Choose a smaller photo.");
      formData.append("photo",compressed,"profile.jpg");
    } finally { image.close(); }
  } else formData.append("photo", file);
  if (previousReference && /^https?:\/\//i.test(previousReference)) {
    formData.append("previousUrl", previousReference);
  }
  const response = await fetch("/api/profile/photo", {
    method: "POST",
    body: formData,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.url) {
    throw new Error(
      payload?.message || "Unable to upload profile photo to durable storage. Please try again."
    );
  }
  return payload.url;
}

/**
 * Safely migrates a legacy IndexedDB photo (`idb:...`) to durable Supabase Storage
 * when the bytes are still accessible on the current device.
 */
export async function migrateLegacyPhotoToDurable(photoReference) {
  if (typeof photoReference !== "string" || !photoReference.startsWith("idb:")) {
    return null;
  }
  const id = photoReference.slice(4);
  if (!id) return null;
  try {
    const database = await openPhotoDatabase();
    const record = await new Promise((resolve, reject) => {
      const tx = database.transaction(PHOTO_STORE, "readonly");
      const req = tx.objectStore(PHOTO_STORE).get(id);
      req.onsuccess = () => {
        database.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        database.close();
        reject(req.error);
      };
    });
    if (!record?.blob || (record.owner && record.owner !== getCurrentMember()?.id)) {
      return null;
    }
    const file = new File(
      [record.blob],
      record.fileName || "profile-photo.jpg",
      { type: record.fileType || record.blob.type || "image/jpeg" }
    );
    const durableUrl = await saveProfilePhoto(file);
    return durableUrl || null;
  } catch {
    return null;
  }
}

export async function getProfilePhoto(photoReference) {
  const blob=await getProfilePhotoBlob(photoReference);
  return blob ? URL.createObjectURL(blob) : null;
}

export async function getProfilePhotoBlob(photoReference) {
  if (
    typeof photoReference !== "string" ||
    !photoReference.startsWith("idb:")
  ) {
    return null;
  }

  const id = photoReference.slice(4);

  if (!id) return null;

  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE,
      "readonly"
    );

    const request = transaction
      .objectStore(PHOTO_STORE)
      .get(id);

    request.onsuccess = () => {
      const record = request.result;
      database.close();

      if (!record?.blob || (record.owner && record.owner !== getCurrentMember()?.id)) {
        resolve(null);
        return;
      }

      resolve(record.blob);
    };

    request.onerror = () => {
      database.close();

      reject(
        request.error ||
          new Error("Unable to retrieve your profile photo.")
      );
    };
  });
}

export async function deleteProfilePhoto(photoReference) {
  if (typeof photoReference !== "string" || !photoReference) {
    return false;
  }

  if (/^https?:\/\//i.test(photoReference)) {
    const response = await fetch("/api/profile/photo", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: photoReference }),
    }).catch(() => null);
    return Boolean(response?.ok);
  }

  if (!photoReference.startsWith("idb:")) {
    return false;
  }

  const id = photoReference.slice(4);

  if (!id) return false;

  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE).delete(id);

    transaction.oncomplete = () => {
      database.close();
      resolve(true);
    };

    transaction.onerror = () => {
      database.close();

      reject(
        transaction.error ||
          new Error("Unable to delete your profile photo.")
      );
    };

    transaction.onabort = () => {
      database.close();

      reject(
        transaction.error ||
          new Error("Photo deletion was cancelled.")
      );
    };
  });
}
