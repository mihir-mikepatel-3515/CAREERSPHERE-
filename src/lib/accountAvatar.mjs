// Only a linked provider's avatar is eligible for the account fallback.
export function googleAvatar(user) {
  const identity=user?.identities?.find(i=>i.provider==="google");
  const meta=identity?.identity_data || (user?.app_metadata?.provider==="google" && user.user_metadata);
  const url=meta?.picture || meta?.avatar_url;
  return typeof url==="string" && /^https:\/\/lh\d+\.googleusercontent\.com\/[a-zA-Z0-9_./=-]+$/.test(url) ? url : "";
}
