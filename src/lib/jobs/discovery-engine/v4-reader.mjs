import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createTemporarySearchIndex } from "./search-index.mjs";

const DEFAULT_STORE_PATH = resolve(".careersphere-temp/job-engine-store.json");
const DEFAULT_STATE_PATH = resolve(".careersphere-temp/worker-state.json");

const indexCache = new Map();
const stateCache = new Map();

export function readV4WorkerState(statePath = DEFAULT_STATE_PATH) {
  if (!existsSync(statePath)) return null;
  try {
    const mtimeMs = statSync(statePath).mtimeMs;
    const hit = stateCache.get(statePath);
    if (hit && hit.mtimeMs === mtimeMs) return hit.data;
    const data = JSON.parse(readFileSync(statePath, "utf8"));
    stateCache.set(statePath, { mtimeMs, data });
    return data;
  } catch {
    return null;
  }
}

function getCachedIndex(storePath) {
  const mtimeMs = statSync(storePath).mtimeMs;
  const hit = indexCache.get(storePath);
  if (hit && hit.mtimeMs === mtimeMs) return hit.index;
  const parsed = JSON.parse(readFileSync(storePath, "utf8"));
  const index = createTemporarySearchIndex();
  const now = Date.now();
  for (const [, entry] of parsed.entries || []) {
    if (!entry || entry.expiresAt <= now) continue;
    if (entry.normalized) index.upsert(entry.normalized);
  }
  indexCache.set(storePath, { mtimeMs, index });
  return index;
}

export function readV4IndexedJobs(filters = {}, storePath = DEFAULT_STORE_PATH) {
  if (!existsSync(storePath)) return { jobs: [], total: 0, source: "v4-empty" };
  try {
    const index = getCachedIndex(storePath);
    const jobs = index.search(filters, new Date());
    return { jobs, total: jobs.length, source: "v4-temp-index", metrics: index.metrics() };
  } catch {
    return { jobs: [], total: 0, source: "v4-error" };
  }
}
