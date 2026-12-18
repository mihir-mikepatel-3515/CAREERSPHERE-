import { isValidSupabaseKey, isValidSupabaseUrl } from "./config.mjs";

export function getSupabaseServerConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !url ||
    !key ||
    !isValidSupabaseUrl(url) ||
    !(
      isValidSupabaseKey(key, "sb_secret_") ||
      isValidSupabaseKey(key, "eyJ")
    )
  ) {
    return null;
  }

  return { url, key };
}
