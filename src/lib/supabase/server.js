import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfigError, getSupabasePublicConfig } from "./config.mjs";

export async function createClient() {
  const config = getSupabasePublicConfig();
  if (!config) {
    throw new Error(getSupabaseConfigError());
  }

  const cookieStore = await cookies();

  return createServerClient(
    config.url,
    config.key,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Cookie updates are handled by the Proxy.
          }
        },
      },
    }
  );
}
