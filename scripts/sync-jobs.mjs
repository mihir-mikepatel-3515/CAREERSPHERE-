import { readFileSync } from "node:fs";

try {
  const localEnv = readFileSync(".env.local", "utf8");
  for (const line of localEnv.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
} catch {}

const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("Set CRON_SECRET in .env.local before running a sync.");
  process.exit(1);
}
const base = process.env.JOBS_SYNC_URL || "http://localhost:3001/api/cron/sync-jobs";
if (base !== "http://localhost:3001/api/cron/sync-jobs" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321") {
  throw new Error("Local sync requires the isolated server and local database.");
}
const scheduled = process.argv[2] === "--scheduled";
const watch = process.argv[2] === "--watch";
const providers = scheduled || watch ? [] : process.argv.slice(2);
if (providers.some(id => !/^[a-z0-9_-]+$/i.test(id))) throw new Error("Invalid provider ID.");
const headers = { "x-cron-secret": secret, "content-type": "application/json" };

async function request(action) {
  const response = await fetch(base, {
    method: "POST", redirect: "error",
    headers,
    body: JSON.stringify(action ? { action, providers: providers.length ? providers : undefined } : {}),
    signal: AbortSignal.timeout(55000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.success) {
    throw new Error(payload.message || `Sync endpoint returned HTTP ${response.status}`);
  }
  return payload;
}

try {
  if (scheduled || watch) {
    do {
      const tickStarted = Date.now();
      try {
        const result = await request("tick");
        console.log(JSON.stringify({ state: result.queued?.state, enqueued: result.queued?.enqueued, processed: result.processed || 0 }));
      } catch (error) {
        if (!watch) throw error;
        console.error(error.message);
      }
      if (watch) await new Promise(resolve => setTimeout(resolve, Math.max(0, 60000 - (Date.now() - tickStarted))));
    } while (watch);
  } else {
    const queued = await request("enqueue");
    const maxBatchesValue = Number(process.env.JOB_SYNC_LOCAL_MAX_BATCHES || 10);
    const maxBatches = Number.isInteger(maxBatchesValue) ? Math.max(1, Math.min(maxBatchesValue, 50)) : 1;
    const batches = [];
    for (let batch = 0; batch < maxBatches; batch += 1) {
      const result = await request("process");
      batches.push(result);
      if (result.results?.some(unit => unit.status !== "success")) process.exitCode = 1;
      if (!result.claimed) break;
    }
    console.log(JSON.stringify({ queued: queued.enqueued || 0, batches: batches.map(({ claimed, processed, results }) => ({ claimed, processed, results })) }, null, 2));
  }
} catch (error) {
  console.error(error.message || "Unable to sync jobs.");
  process.exitCode = 1;
}
