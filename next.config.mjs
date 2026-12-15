/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["192.168.1.8", "192.168.0.144", "192.168.1.6"],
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

export default nextConfig;
