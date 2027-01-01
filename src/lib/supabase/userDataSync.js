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
  "careersphere-wishlist-",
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
const latestResumeWrite = new Map();
const inFlightHydrations = new Map();
const inFlightLatestProfile = new Map();
const profileRevisions = new Map();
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

function removeOutboxEntry(userId, entry) {
  storeOutbox(
    userId,
    readOutbox(userId).filter((item) => item.key !== entry.key || JSON.stringify(item) !== JSON.stringify(entry))
  );
}

async function sendEntry(userId, entry, { advanceQueue = true } = {}) {
  if (activeUserId !== userId) return false;
  const response = await fetch("/api/user-data", {
    method: entry.deleted ? "DELETE" : "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      entry.deleted ? { key: entry.key } : {
        key: entry.key, value: entry.value,
        ...(Object.hasOwn(entry, "expectedRevision") ? { expectedRevision: entry.expectedRevision } : {}),
      }
    ),
  });
  if (!response.ok) {
    if (response.status === 409 && Object.hasOwn(entry, "expectedRevision")) {
      window.dispatchEvent(new Event("careersphere-profile-conflict"));
    }
    return false;
  }
  if (Object.hasOwn(entry, "expectedRevision")) {
    const { revision } = await response.json().catch(() => ({}));
    if (typeof revision === "string") {
      profileRevisions.set(entry.key, revision);
      const queued = readOutbox(userId).find(item => item.key === entry.key);
      if (advanceQueue && queued && queued.expectedRevision === entry.expectedRevision && JSON.stringify(queued) !== JSON.stringify(entry)) {
        updateOutbox(userId, { ...queued, expectedRevision: revision });
      }
    }
  }
  removeOutboxEntry(userId, entry);
  return true;
}

function serializeWrite(entry, write) {
  const previous = pendingWrites.get(entry.key) || Promise.resolve();
  const next = previous
    .catch(() => null)
    .then(write)
    .catch(() => false);
  pendingWrites.set(entry.key, next);
  next.finally(() => {
    if (pendingWrites.get(entry.key) === next) pendingWrites.delete(entry.key);
  });
  return next;
}

function enqueueEntry(userId, entry) {
  if (!entry.deleted && entry.key === "careersphere-profile-" + userId) {
    const previous = readOutbox(userId).find(item => item.key === entry.key);
    const expectedRevision = previous && Object.hasOwn(previous, "expectedRevision")
      ? previous.expectedRevision : profileRevisions.get(entry.key) ?? null;
    updateOutbox(userId, { ...entry, expectedRevision });
    return serializeWrite(entry, () => {
      const pending = readOutbox(userId).find(item => item.key === entry.key);
      return pending ? sendEntry(userId, pending) : true;
    });
  }
  updateOutbox(userId, entry);
  if (!entry.deleted && pendingWrites.has(entry.key) && entry.key === "careersphere-resumes-" + userId) {
    // Persist to the local outbox immediately and coalesce typing bursts before network writes.
    const token = Symbol();
    latestResumeWrite.set(entry.key,token);
    const delay = new Promise(resolve=>setTimeout(resolve,450));
    return serializeWrite(entry,async()=>{
      await delay;
      if(latestResumeWrite.get(entry.key)!==token) return true;
      latestResumeWrite.delete(entry.key);
      return sendEntry(userId,entry);
    });
  }
  return serializeWrite(entry, () => sendEntry(userId, entry));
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
    if (pendingWrites.has(entry.key)) continue;
    const synced = await serializeWrite(entry, () => {
      const current = readOutbox(userId).find(item => item.key === entry.key);
      if (current?.key === "careersphere-profile-" + userId && !current.deleted && !Object.hasOwn(current, "expectedRevision")) {
        window.dispatchEvent(new Event("careersphere-profile-conflict"));
        return false;
      }
      return current ? sendEntry(userId, current) : true;
    });
    if (!synced) break;
  }
}

export async function hydrateSupabaseUserData(userId) {
  if (typeof window === "undefined" || !userId) return { success: false };
  installWriteThrough();
  const normalizedId = String(userId);
  activeUserId = normalizedId;
  if (hydratedUserId === activeUserId) {
    void flushOutbox(activeUserId);
    return { success: true };
  }
  const existingHydration = inFlightHydrations.get(normalizedId);
  if (existingHydration) {
    return existingHydration;
  }
  const task = (async () => {
    const response = await fetch("/api/user-data", { cache: "no-store" }).catch(() => null);
    if (!response?.ok) return { success: false };
    const result = await response.json().catch(() => ({}));
    if (activeUserId !== normalizedId) return { success: false };
    hydratedUserId = activeUserId;

    const profileKey = "careersphere-profile-" + normalizedId;
    profileRevisions.set(profileKey, (result.rows || []).find(row => row.data_key === profileKey)?.updated_at ?? null);
    applyingCloudData = true;
    try {
      for (const row of result.rows || []) {
        const ownOnboarding = row?.data_key === `careersphere-onboarding-${activeUserId}`;
        if (!ownOnboarding && !isCareerSphereDataKey(row?.data_key)) continue;
        if (!SINGLE_USER_DATA_KEYS.has(row.data_key) && !row.data_key.endsWith("-" + activeUserId)) continue;
        if (readOutbox(activeUserId).some(entry => entry.key === row.data_key) || pendingWrites.has(row.data_key)) continue;
        const local = window.localStorage.getItem(row.data_key);
        if (local !== null && row.data_key !== "careersphere-profile-" + activeUserId &&
            row.data_key !== "careersphere-resumes-" + activeUserId &&
            row.data_key !== "careersphere-cover-letters-" + activeUserId &&
            row.data_key !== "careersphere-portfolios-" + activeUserId &&
            row.data_key !== "careersphere-wishlist-" + activeUserId) continue;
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
    window.dispatchEvent(new Event("careersphere-profile-updated"));
    return { success: true };
  })().finally(() => {
    if (inFlightHydrations.get(normalizedId) === task) {
      inFlightHydrations.delete(normalizedId);
    }
  });
  inFlightHydrations.set(normalizedId, task);
  return task;
}

export function deactivateSupabaseUserData() {
  activeUserId = "";
  hydratedUserId = "";
  profileRevisions.clear();
}

// Approvals must be acknowledged before the profile or review UI changes.
export async function commitProfile(key, value) {
  const userId = activeUserId;
  if (!userId || key !== `careersphere-profile-${userId}`) {
    throw new Error("Profile session unavailable. Please sign in again.");
  }
  const entry = { key, value };
  // Failed approvals stay in review. Never retry them silently on reconnect.
  const saved = await serializeWrite(entry, async () => {
    const previous = readOutbox(userId).find(item => item.key === key);
    const expectedRevision = previous && Object.hasOwn(previous, "expectedRevision")
      ? previous.expectedRevision : profileRevisions.get(key) ?? null;
    if (!await sendEntry(userId, { ...entry, expectedRevision }, { advanceQueue: false }) || userId !== activeUserId) return false;
    if (previous) removeOutboxEntry(userId, previous);
    if (!readOutbox(userId).some(item => item.key === key)) {
      nativeSetItem.call(window.localStorage, key, JSON.stringify(value));
    }
    return true;
  });
  if (!saved) {
    throw new Error("Could not sync your profile. Check your connection and retry.");
  }
}

export async function latestProfileState(userId, onStored) {
  if (!userId) {
    const err = new Error("Your session expired. Please sign in again.");
    err.status = 401;
    err.code = "AUTH_REQUIRED";
    throw err;
  }
  const normalizedId = String(userId);
  const key = "careersphere-profile-" + normalizedId;
  const existing = inFlightLatestProfile.get(normalizedId);
  if (existing) {
    const result = await existing;
    onStored?.(result.profile ?? {});
    return result.returning;
  }
  const task = (async () => {
    await pendingWrites.get(key);
    let response;
    try {
      response = await fetch("/api/user-data", { cache: "no-store" });
    } catch (networkErr) {
      const err = new Error("Could not load your profile right now.");
      err.status = 0;
      err.code = networkErr?.name === "AbortError" ? "ABORTED" : "NETWORK_ERROR";
      throw err;
    }
    if (!response.ok) {
      const err = new Error(
        response.status === 401
          ? "Your session expired. Please sign in again."
          : "Could not load your profile right now."
      );
      err.status = response.status;
      err.code = response.status === 401 ? "AUTH_REQUIRED" : "FETCH_FAILED";
      throw err;
    }
    if (activeUserId && activeUserId !== normalizedId) {
      const err = new Error("Your session changed. Please reload.");
      err.status = 409;
      err.code = "SESSION_CHANGED";
      throw err;
    }
    if (!activeUserId) {
      activeUserId = normalizedId;
    }
    const { rows = [] } = await response.json();
    if (activeUserId && activeUserId !== normalizedId) {
      const err = new Error("Your session changed. Please reload.");
      err.status = 409;
      err.code = "SESSION_CHANGED";
      throw err;
    }
    const row = rows.find(row => row.data_key === key);
    const profile = row?.data;
    if (!pendingWrites.has(key) && !readOutbox(normalizedId).some(item => item.key === key)) {
      profileRevisions.set(key, row?.updated_at ?? null);
      if (profile) nativeSetItem.call(window.localStorage, key, JSON.stringify(profile));
    }
    return {
      profile,
      returning: Boolean(rows.find(row => row.data_key === "member-login-state")?.data?.returning),
    };
  })().finally(() => {
    if (inFlightLatestProfile.get(normalizedId) === task) {
      inFlightLatestProfile.delete(normalizedId);
    }
  });
  inFlightLatestProfile.set(normalizedId, task);
  const result = await task;
  onStored?.(result.profile ?? {});
  return result.returning;
}

export async function confirmDocumentSave(userId,kind="resumes") {
  const key = "careersphere-"+kind+"-" + userId;
  const result = await pendingWrites.get(key);
  return activeUserId === userId && result !== false && !readOutbox(userId).some(item => item.key === key);
}
