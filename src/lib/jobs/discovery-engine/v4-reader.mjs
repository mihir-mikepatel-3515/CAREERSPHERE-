import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createTemporarySearchIndex } from "./search-index.mjs";

const DEFAULT_STORE_PATH = resolve(".careersphere-temp/job-engine-store.json");
const DEFAULT_STATE_PATH = resolve(".careersphere-temp/worker-state.json");

export function readV4WorkerState(statePath = DEFAULT_STATE_PATH) {
  if (!existsSync(statePath)) return null;
  try {
    return JSON.parse(readFileSync(statePath, "utf8"));
  } catch {
    return null;
  }
}

export function readV4IndexedJobs(filters = {}, storePath = DEFAULT_STORE_PATH) {
  if (!existsSync(storePath)) return { jobs: [], total: 0, source: "v4-empty" };
  try {
    const parsed = JSON.parse(readFileSync(storePath, "utf8"));
    const index = createTemporarySearchIndex();
    const now = Date.now();
    for (const [, entry] of parsed.entries || []) {
      if (!entry || entry.expiresAt <= now) continue;
      if (entry.normalized) index.upsert(entry.normalized);
    }
    const jobs = index.search(filters, new Date(now));
    return { jobs, total: jobs.length, source: "v4-temp-index", metrics: index.metrics() };
  } catch {
    return { jobs: [], total: 0, source: "v4-error" };
  }
}
