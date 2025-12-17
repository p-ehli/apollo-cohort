import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use turbopack config for better-sqlite3
  turbopack: {},
  webpack: (config, { isServer }) => {
    // Fix for better-sqlite3 when using webpack
    if (isServer) {
      config.externals.push("better-sqlite3");
    }
    return config;
  },
};

export default nextConfig;
