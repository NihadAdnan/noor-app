import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The libSQL client loads a native module for local files; keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  experimental: {
    // Product photo uploads go through a server action: several 4 MB photos at once.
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
