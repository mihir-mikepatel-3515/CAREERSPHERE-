const OUTBOX_PREFIX = "cs_supabase_data_outbox_";
const APP_DATA_PREFIXES = [
  "careersphere-profile-",
  "careersphere-proposals-",
  "careersphere-resumes-",
  "careersphere-portfolios-",
  "careersphere-cover-letters-",
  "careersphere-applications-",
  "careersphere-saved-jobs-",
  "careersphere-notification-preferences-",
  "careersphere-notifications-read-",
  "careersphere-profile-draft-",
  "careersphere-master-draft-",
  "careersphere-interviews-",
  "careersphere-ai-agent-chat-",
  "careersphere-career-plan-",
];
const SINGLE_USER_DATA_KEYS = new Set([
  "careersphere-public-resumes",
  "careersphere-public-portfolios",
]);
let activeUserId = "";
let hydratedUserId = "";
let applyingCloudData = false;
let installed = false;
const pendingWrites = new Map();
let nativeSetItem;
let nativeRemoveItem;

function isCareerSphereDataKey(key) {
  return (
    typeof key === "string" &&
    !key.startsWith(OUTBOX_PREFIX) &&
    (SINGLE_USER_DATA_KEYS.has(key) || APP_DATA_PREFIXES.some((prefix) => key.startsWith(prefix)))
  );
}

function storeOutbox(userId, entries) {
  if (!nativeSetItem || !userId) return;
  try {
    nativeSetItem.call(
      window.localStorage,
      `${OUTBOX_PREFIX}${userId}`,
      JSON.stringify(entries)
    );
  } catch {
    // Keep the local cache usable when the browser is out of storage space.
  }
}

function readOutbox(userId) {
  try {
    const value = window.localStorage.getItem(`${OUTBOX_PREFIX}${userId}`);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function updateOutbox(userId, entry) {
  const entries = readOutbox(userId).filter((item) => item.key !== entry.key);
  entries.push(entry);
  storeOutbox(userId, entries);
}

function removeOutboxEntry(userId, key) {
  storeOutbox(
    userId,
    readOutbox(userId).filter((item) => item.key !== key)
  );
}

async function sendEntry(userId, entry) {
  if (activeUserId !== userId) return false;
  const response = await fetch("/api/user-data", {
    method: entry.deleted ? "DELETE" : "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      entry.deleted ? { key: entry.key } : { key: entry.key, value: entry.value }
    ),
  });
  if (!response.ok) return false;
  removeOutboxEntry(userId, entry.key);
  return true;
}

function enqueueEntry(userId, entry) {
  updateOutbox(userId, entry);
  const previous = pendingWrites.get(entry.key) || Promise.resolve();
  const next = previous
    .catch(() => null)
    .then(() => sendEntry(userId, entry))
    .catch(() => false);
  pendingWrites.set(entry.key, next);
  next.finally(() => {
    if (pendingWrites.get(entry.key) === next) pendingWrites.delete(entry.key);
  });
  return next;
}

function decodeStoredValue(rawValue) {
  try {
    return JSON.parse(rawValue);
  } catch {
    return rawValue;
  }
}

function installWriteThrough() {
  if (installed || typeof window === "undefined") return;
  const storagePrototype = Object.getPrototypeOf(window.localStorage);
  nativeSetItem = storagePrototype.setItem;
  nativeRemoveItem = storagePrototype.removeItem;

  storagePrototype.setItem = function setCareerSphereItem(key, value) {
    nativeSetItem.call(this, key, value);
    const normalizedKey = String(key);
    if (
      this === window.localStorage &&
      activeUserId &&
      !applyingCloudData &&
      isCareerSphereDataKey(normalizedKey)
    ) {
      enqueueEntry(activeUserId, {
        key: normalizedKey,
        value: decodeStoredValue(String(value)),
        deleted: false,
      });
    }
  };

  storagePrototype.removeItem = function removeCareerSphereItem(key) {
    nativeRemoveItem.call(this, key);
    const normalizedKey = String(key);
    if (
      this === window.localStorage &&
      activeUserId &&
      !applyingCloudData &&
      isCareerSphereDataKey(normalizedKey)
    ) {
      enqueueEntry(activeUserId, { key: normalizedKey, deleted: true });
    }
  };

  const retryPending = () => {
    if (activeUserId) void flushOutbox(activeUserId);
  };
  window.addEventListener("online", retryPending);
  window.addEventListener("focus", retryPending);
  installed = true;
}

async function flushOutbox(userId) {
  for (const entry of readOutbox(userId)) {
    const synced = await sendEntry(userId, entry).catch(() => false);
    if (!synced) break;
  }
}

export async function hydrateSupabaseUserData(userId) {
  if (typeof window === "undefined" || !userId) return { success: false };
  installWriteThrough();
  activeUserId = String(userId);
  if (hydratedUserId === activeUserId) {
    void flushOutbox(activeUserId);
    return { success: true };
  }
  const response = await fetch("/api/user-data", { cache: "no-store" }).catch(() => null);
  if (!response?.ok) return { success: false };
  const result = await response.json().catch(() => ({}));
  hydratedUserId = activeUserId;

  applyingCloudData = true;
  try {
    for (const row of result.rows || []) {
      if (!isCareerSphereDataKey(row?.data_key)) continue;
      // Keep existing browser data intact. Import cloud-only keys, while leaving
      // a local value in place when both stores already contain that key.
      if (window.localStorage.getItem(row.data_key) !== null) continue;
      nativeSetItem.call(
        window.localStorage,
        row.data_key,
        JSON.stringify(row.data)
      );
    }
  } finally {
    applyingCloudData = false;
  }

  await flushOutbox(activeUserId);
  window.dispatchEvent(new Event("careersphere-user-data-ready"));
  return { success: true };
}

export function deactivateSupabaseUserData() {
  activeUserId = "";
  hydratedUserId = "";
}

// Approvals must be acknowledged before the profile or review UI changes.
export async function commitProfile(key, value) {
  const userId = activeUserId;
  if (!userId || key !== `careersphere-profile-${userId}`) {
    throw new Error("Profile session unavailable. Please sign in again.");
  }
  await pendingWrites.get(key);
  if (!await sendEntry(userId, { key, value }) || userId !== activeUserId) {
    throw new Error("Could not sync your profile. Check your connection and retry.");
  }
  nativeSetItem.call(window.localStorage, key, JSON.stringify(value));
}
