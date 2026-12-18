const SUPABASE_CONFIG_ERROR =
  "Supabase configuration is missing or invalid. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or the legacy NEXT_PUBLIC_SUPABASE_ANON_KEY), then restart Next.js.";

export function isValidSupabaseUrl(value) {
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      (url.pathname === "/" || url.pathname === "")
    );
  } catch {
    return false;
  }
}

export function isValidSupabaseKey(value, prefix) {
  if (prefix !== "eyJ" && value.startsWith(prefix)) {
    return /^[A-Za-z0-9_-]+$/.test(value.slice(prefix.length));
  }

  const parts = value.split(".");
  return (
    value.startsWith("eyJ") &&
    parts.length === 3 &&
    parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))
  );
}

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (
    !url ||
    !key ||
    !isValidSupabaseUrl(url) ||
    !isValidSupabaseKey(key, "sb_publishable_")
  ) {
    return null;
  }

  return { url, key };
}

export function getSupabaseConfigError() {
  return SUPABASE_CONFIG_ERROR;
}
