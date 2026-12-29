// Never start or probe hosted infrastructure. Use the same files and precedence as next dev.
import nextEnv from "@next/env";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { getSupabaseServerConfig } from "../src/lib/supabase/server-config.mjs";
import { getSupabasePublicConfig } from "../src/lib/supabase/config.mjs";

nextEnv.loadEnvConfig(process.cwd(), true);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
if (!["http://127.0.0.1:54321", "http://localhost:54321"].includes(url) || process.env.VERCEL) process.exit(0);
const config = getSupabaseServerConfig();
const client = getSupabasePublicConfig();
function stop(reason) {
  console.error("Local Supabase verification failed.", reason);
  process.exit(1);
}
if (!config || !client) stop("Check the server and public settings in .env.local against .env.example.");
async function probe(path, key, options = {}) {
  try {
    return await fetch(url + path, {
      redirect: "error", signal: AbortSignal.timeout(3000), ...options,
      headers: { apikey: key, "Content-Type": "application/json",
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}) },
    });
  } catch { return null; }
}
let health = await probe("/auth/v1/health", client.key);
if (!health && existsSync(join(homedir(), ".colima/careersphere/colima.yaml"))) {
  const run = command => spawnSync("colima", [command, "-p", "careersphere"], { stdio: "ignore", timeout: 120000 });
  if (run("status").status !== 0) {
    console.log("Starting the existing careersphere Colima profile…");
    run("start");
  }
}
for (let attempt = 0; attempt < 30; attempt++) {
  if (health?.ok) {
    const result = await probe("/rest/v1/rpc/consume_api_rate_limit", config.key, {
      method: "POST", body: JSON.stringify({
        p_key_hash: createHash("sha256").update("careersphere:local-startup").digest("hex"),
        p_limit: 60, p_window_seconds: 60,
      }),
    });
    if (result?.ok && typeof (await result.json())[0]?.allowed === "boolean") {
      console.log("Local Supabase Auth and rate-limit RPC ready.");
      process.exit(0);
    }
    if ([401,403].includes(result?.status)) stop("Verify the local server key and service_role RPC permission.");
    if (result?.status === 404 && attempt > 5) stop("Check migration 20261217140000_api_rate_limits.sql and the REST schema cache.");
  }
  await delay(1000);
  health = await probe("/auth/v1/health", client.key);
}
stop("Check colima status -p careersphere and local Supabase container health before restarting dev.");
