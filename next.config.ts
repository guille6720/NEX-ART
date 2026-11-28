import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEX_ART_LOCAL_DEMO === "1" ? { distDir: ".next/demo" } : {}),
  serverExternalPackages: ["pdf-lib", "xlsx", "jszip"],
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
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
