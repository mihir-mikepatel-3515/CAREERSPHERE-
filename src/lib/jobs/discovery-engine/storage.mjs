import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const DEFAULT_TEMP_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

export function createTemporaryJobStore({ ttlMs = DEFAULT_TEMP_TTL_MS, now = () => Date.now(), filePath = null } = {}) {
  const records = new Map();
  let expiredRemoved = 0;

  function loadFromDisk() {
    if (!filePath || !existsSync(filePath)) return;
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8"));
      if (Array.isArray(parsed.entries)) {
        for (const [id, entry] of parsed.entries) {
          if (typeof id === "string" && entry && typeof entry === "object") records.set(id, entry);
        }
      }
      if (Number.isFinite(parsed.expiredRemoved)) expiredRemoved = parsed.expiredRemoved;
    } catch {
      // Corrupt or interrupted file recovers safely as an empty store.
      records.clear();
    }
  }

  function flushToDisk() {
    if (!filePath) return;
    const dir = dirname(filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, JSON.stringify({ expiredRemoved, entries: [...records.entries()] }), "utf8");
    renameSync(tmp, filePath);
  }

  loadFromDisk();

  function purgeExpired({ persist = false } = {}) {
    const t = now();
    let removed = 0;
    for (const [id, entry] of records.entries()) {
      if (entry.expiresAt <= t) {
        records.delete(id);
        removed++;
      }
    }
    expiredRemoved += removed;
    if (removed > 0 && persist) flushToDisk();
    return removed;
  }

  function put(id, payload, customTtlMs = ttlMs) {
    if (!id || typeof id !== "string") throw new Error("Temporary job record requires a string id.");
    const t = now();
    const record = {
      id,
      status: payload.status || "raw",
      raw: payload.raw || null,
      metadata: payload.metadata || {},
      translation: payload.translation || null,
      requirements: payload.requirements || null,
      verification: payload.verification || null,
      normalized: payload.normalized || null,
      updatedAt: t,
      expiresAt: t + Math.max(1000, customTtlMs),
    };
    records.set(id, record);
    flushToDisk();
    return record;
  }

  function get(id) {
    purgeExpired({ persist: true });
    return records.get(id) || null;
  }

  function remove(id) {
    const deleted = records.delete(id);
    if (deleted) flushToDisk();
    return deleted;
  }

  function list({ status } = {}) {
    purgeExpired({ persist: true });
    const out = [];
    for (const entry of records.values()) {
      if (!status || entry.status === status) out.push(entry);
    }
    return out;
  }

  function metrics() {
    purgeExpired({ persist: true });
    let bytes = 0;
    const byStatus = {};
    for (const entry of records.values()) {
      bytes += Buffer.byteLength(JSON.stringify(entry), "utf8");
      byStatus[entry.status] = (byStatus[entry.status] || 0) + 1;
    }
    return {
      adapter: filePath ? "local-durable-file-ttl" : "local-ttl-memory",
      durableAcrossRestarts: Boolean(filePath),
      count: records.size,
      expiredRemoved,
      bytesUsed: bytes,
      byStatus,
      estimatedMonthlyCostUsd: 0,
    };
  }

  return { put, get, remove, list, purgeExpired, flushToDisk, metrics };
}
