import { createRequire } from "node:module";
import nextEnv from "@next/env";

const args = process.argv.slice(2);
const index = args.findIndex(arg => arg === "--port" || arg === "-p");
const port = index >= 0 ? args[index + 1] :
  args.find(arg => arg.startsWith("--port="))?.slice(7) || process.env.PORT || "3000";
// Only override the two local development origins, never hosted settings.
const { parsedEnv } = nextEnv.loadEnvConfig(process.cwd(), true);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || parsedEnv?.NEXT_PUBLIC_SUPABASE_URL;
if (["http://127.0.0.1:54321", "http://localhost:54321"].includes(url) && ["3000", "3001"].includes(port)) {
  process.env.NEXT_PUBLIC_APP_URL = process.env.CAREERSPHERE_BASE_URL = "http://localhost:" + port;
  process.env.NEXT_DIST_DIR = port === "3001" ? ".next-manual" : ".next";
  nextEnv.updateInitialEnv({ NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL, CAREERSPHERE_BASE_URL: process.env.CAREERSPHERE_BASE_URL, NEXT_DIST_DIR: process.env.NEXT_DIST_DIR });
}
const require = createRequire(import.meta.url);
process.argv.splice(1, 1, require.resolve("next/dist/bin/next"), "dev");
require("next/dist/bin/next");
