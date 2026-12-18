import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfigError } from "./config.mjs";
import { getSupabaseServerConfig } from "./server-config.mjs";

export function createSupabaseAdminClient() {
  const config = getSupabaseServerConfig();
  if (!config) {
    throw new Error(
      `${getSupabaseConfigError()} A valid SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) is also required for server-only operations.`
    );
  }

  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
