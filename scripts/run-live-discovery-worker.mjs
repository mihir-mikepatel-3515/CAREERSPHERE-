import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createTemporaryJobStore } from "../src/lib/jobs/discovery-engine/storage.mjs";
import { createTemporarySearchIndex } from "../src/lib/jobs/discovery-engine/search-index.mjs";
import { runLiveDiscoveryCycle } from "../src/lib/jobs/discovery-engine/worker.mjs";

const storePath = resolve(".careersphere-temp/job-engine-store.json");
const statePath = resolve(".careersphere-temp/worker-state.json");
const lockPath = resolve(".careersphere-temp/worker.lock");
const once = process.argv.includes("--once");

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function acquireLock() {
  mkdirSync(dirname(lockPath), { recursive: true });
  try {
    writeFileSync(lockPath, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }), { flag: "wx" });
    return true;
  } catch {
    if (existsSync(lockPath)) {
      try {
        const existing = JSON.parse(readFileSync(lockPath, "utf8"));
        if (!isPidAlive(existing?.pid)) {
          unlinkSync(lockPath);
          writeFileSync(lockPath, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString(), recoveredFromStalePid: existing?.pid }), { flag: "wx" });
          return true;
        }
      } catch { /* fall through */ }
    }
    return false;
  }
}

function releaseLock() {
  try { if (existsSync(lockPath)) unlinkSync(lockPath); } catch { /* ignore */ }
}

if (!acquireLock()) {
  console.error("Another live discovery worker holds .careersphere-temp/worker.lock. Exiting to prevent concurrent writes.");
  process.exit(1);
}

const store = createTemporaryJobStore({ filePath: storePath });
const index = createTemporarySearchIndex();

function writeAtomic(filePath, data) {
  const dir = dirname(filePath);
  mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  renameSync(tmp, filePath);
}

const controlPath = resolve(".careersphere-temp/engine-control.json");

function isPaused() {
  if (!existsSync(controlPath)) return false;
  try { return Boolean(JSON.parse(readFileSync(controlPath, "utf8"))?.paused); } catch { return false; }
}

async function tick() {
  if (isPaused()) {
    const prev = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
    writeAtomic(statePath, { ...prev, mode: once ? "single-cycle" : "continuous", paused: true, pid: process.pid, workerHeartbeat: new Date().toISOString() });
    console.log(JSON.stringify({ status: "paused", workerHeartbeat: new Date().toISOString() }));
    return;
  }
  const summary = await runLiveDiscoveryCycle({ store, index });
  writeAtomic(statePath, { mode: once ? "single-cycle" : "continuous", paused: false, pid: process.pid, ...summary });
  console.log(JSON.stringify({
    completedAt: summary.completedAt,
    operationalProviders: summary.operationalProviders,
    totalProviders: summary.totalProviders,
    failureCount: summary.failureCount,
    totalDiscovered: summary.totalDiscovered,
    totalMerged: summary.totalMerged,
    tempStoreCount: summary.temporaryStorage.count,
    tempStoreBytes: summary.temporaryStorage.bytesUsed,
    providers: summary.providers.filter(p => p.status === "operational" || p.status === "error").map(p => ({ id: p.id, status: p.status, discovered: p.discovered, error: p.error })),
  }, null, 2));
}

try {
  await tick();
  if (once) {
    releaseLock();
  } else {
    const interval = setInterval(() => { void tick(); }, 15 * 60_000);
    const stop = () => { clearInterval(interval); releaseLock(); process.exit(0); };
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
  }
} catch (error) {
  releaseLock();
  throw error;
}
