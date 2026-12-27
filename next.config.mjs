import createNextIntlPlugin from "next-intl/plugin";

// next-intl 4 only auto-discovers ./(src/)i18n/request.ts; our request config
// lives at the repo root, so point the plugin at it (Phase 5, #194).
const withNextIntl = createNextIntlPlugin("./i18n.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "files.edgestore.dev",
        port: "",
        // pathname: '/account123/**',
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        port: "",
        // pathname: '/account123/**',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
