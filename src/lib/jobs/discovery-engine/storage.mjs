export const DEFAULT_TEMP_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

export function createTemporaryJobStore({ ttlMs = DEFAULT_TEMP_TTL_MS, now = () => Date.now() } = {}) {
  const records = new Map();
  let expiredRemoved = 0;

  function purgeExpired() {
    const t = now();
    let removed = 0;
    for (const [id, entry] of records.entries()) {
      if (entry.expiresAt <= t) {
        records.delete(id);
        removed++;
      }
    }
    expiredRemoved += removed;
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
    return record;
  }

  function get(id) {
    purgeExpired();
    return records.get(id) || null;
  }

  function remove(id) {
    return records.delete(id);
  }

  function list({ status } = {}) {
    purgeExpired();
    const out = [];
    for (const entry of records.values()) {
      if (!status || entry.status === status) out.push(entry);
    }
    return out;
  }

  function metrics() {
    purgeExpired();
    let bytes = 0;
    const byStatus = {};
    for (const entry of records.values()) {
      bytes += Buffer.byteLength(JSON.stringify(entry), "utf8");
      byStatus[entry.status] = (byStatus[entry.status] || 0) + 1;
    }
    return {
      adapter: "local-ttl-memory",
      count: records.size,
      expiredRemoved,
      bytesUsed: bytes,
      byStatus,
      estimatedMonthlyCostUsd: 0,
    };
  }

  return { put, get, remove, list, purgeExpired, metrics };
}
