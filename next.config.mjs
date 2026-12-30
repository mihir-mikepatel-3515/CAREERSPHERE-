import { withSentryConfig } from "@sentry/nextjs/config";

/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["playwright-core"],
  distDir: process.env.NODE_ENV === "development" && process.env.NEXT_DIST_DIR === ".next-manual" ? ".next-manual" : ".next",
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["192.168.1.8", "192.168.0.144", "192.168.1.6"],
  async headers() {
    const scriptSources = ["'self'", "'unsafe-inline'", ...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : [])];
    const isLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(process.env.NEXT_PUBLIC_APP_URL || "");
    const productionUpgrade = process.env.NODE_ENV === "production" && !isLocalHttp ? "; upgrade-insecure-requests" : "";
    const contentSecurityPolicy = [
      "default-src 'self'",
      `script-src ${scriptSources.join(" ")}`,
      "style-src 'self' 'unsafe-inline' https:",
      "img-src 'self' data: blob: https:" + (process.env.NODE_ENV==="development" && process.env.NEXT_PUBLIC_SUPABASE_URL==="http://127.0.0.1:54321"?" http://127.0.0.1:54321":""),
      "font-src 'self' data: https:",
      "connect-src 'self' https: wss:" + (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321" ? " http://127.0.0.1:54321" : ""),
      "media-src 'self' blob: https:",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https:",
      "frame-ancestors 'none'",
    ].join(";") + productionUpgrade;

    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self)" },
      ],
    }];
  },
  async redirects() {
    return [
      {
        source: "/admin",
        destination: "/admin/dashboard",
        permanent: false,
      },
      {
        source: "/candidate",
        destination: "/candidate/dashboard",
        permanent: false,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
});
