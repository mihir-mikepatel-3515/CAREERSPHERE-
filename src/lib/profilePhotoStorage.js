
"use client";

import { getCurrentMember } from "./memberAuth";

const DATABASE_NAME = "careersphere-media";
const DATABASE_VERSION = 1;
const PHOTO_STORE = "profilePhotos";

const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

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
    throw new Error("Photo size must be 2 MB or less.");
  }

  if (file.size === 0) {
    throw new Error("The selected photo is empty.");
  }
}

export async function saveProfilePhoto(file, previousReference = "") {
  validatePhoto(file);

  try {
    const formData = new FormData();
    formData.append("photo", file);
    if (previousReference && /^https?:\/\//i.test(previousReference)) {
      formData.append("previousUrl", previousReference);
    }
    const response = await fetch("/api/profile/photo", {
      method: "POST",
      body: formData,
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok && payload?.url) {
      return payload.url;
    }
    if (response.status >= 400 && response.status < 500 && response.status !== 401) {
      throw new Error(payload.message || "Unable to upload profile photo.");
    }
  } catch (error) {
    if (error instanceof Error && /2 MB|JPG|empty/i.test(error.message)) {
      throw error;
    }
  }

  const database = await openPhotoDatabase();
  const id = createPhotoId();

  const photoRecord = {
    id,
    owner: getCurrentMember()?.id,
    blob: file,
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size,
    createdAt: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE).put(photoRecord);

    transaction.oncomplete = () => {
      database.close();
      resolve(`idb:${id}`);
    };

    transaction.onerror = () => {
      database.close();

      reject(
        transaction.error ||
          new Error("Unable to save your profile photo.")
      );
    };

    transaction.onabort = () => {
      database.close();

      reject(
        transaction.error ||
          new Error("Photo saving was cancelled.")
      );
    };
  });
}

export async function getProfilePhoto(photoReference) {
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

      resolve(URL.createObjectURL(record.blob));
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
