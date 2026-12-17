export default function robots() {
  const configured = process.env.CAREERSPHERE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://careersphere.example";
  const siteUrl = configured.startsWith("http") ? configured.replace(/\/$/, "") : `https://${configured.replace(/\/$/, "")}`;
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/candidate", "/api"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
