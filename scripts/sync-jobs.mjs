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
const base = process.env.JOBS_SYNC_URL || "http://localhost:3000/api/cron/sync-jobs";
const response = await fetch(base, { method: "POST", headers: { "x-cron-secret": secret, "content-type": "application/json" }, body: "{}" });
const payload = await response.json().catch(() => ({}));
console.log(JSON.stringify(payload, null, 2));
if (!response.ok || !payload.success) process.exitCode = 1;
