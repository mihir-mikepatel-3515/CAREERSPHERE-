import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "./config.mjs";

export function createClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  return createBrowserClient(config.url, config.key);
}
