import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createTemporaryJobStore } from "../src/lib/jobs/discovery-engine/storage.mjs";
import { createTemporarySearchIndex } from "../src/lib/jobs/discovery-engine/search-index.mjs";
import { runLiveDiscoveryCycle } from "../src/lib/jobs/discovery-engine/worker.mjs";

const storePath = resolve(".careersphere-temp/job-engine-store.json");
const statePath = resolve(".careersphere-temp/worker-state.json");
const once = process.argv.includes("--once");

const store = createTemporaryJobStore({ filePath: storePath });
const index = createTemporarySearchIndex();

function writeAtomic(filePath, data) {
  const dir = dirname(filePath);
  mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  renameSync(tmp, filePath);
}

async function tick() {
  const summary = await runLiveDiscoveryCycle({ store, index });
  writeAtomic(statePath, { mode: once ? "single-cycle" : "continuous", pid: process.pid, ...summary });
  console.log(JSON.stringify({
    completedAt: summary.completedAt,
    operationalProviders: summary.operationalProviders,
    totalProviders: summary.totalProviders,
    failureCount: summary.failureCount,
    totalDiscovered: summary.totalDiscovered,
    totalMerged: summary.totalMerged,
    tempStoreCount: summary.temporaryStorage.count,
    tempStoreBytes: summary.temporaryStorage.bytesUsed,
    providers: summary.providers.map(p => ({ id: p.id, status: p.status, discovered: p.discovered, error: p.error })),
  }, null, 2));
}

await tick();
if (!once) {
  const interval = setInterval(() => { void tick(); }, 15 * 60_000);
  const stop = () => { clearInterval(interval); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
