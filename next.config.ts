import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Authenticated internal app: every page is rendered per request from the
  // session cookie, so Cache Components / prerendering are deliberately off.
  cacheComponents: false,
  // Lets the dev server serve HMR assets when opened through the LAN IP.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  experimental: {
    serverActions: { bodySizeLimit: "25mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
