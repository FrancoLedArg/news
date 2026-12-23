import type { NextConfig } from "next";

import "./src/env";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Every photo is already in its final size.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
  experimental: {
    authInterrupts: true,
    globalNotFound: true,
    // The icon set re-exports thousands of icons; load only the ones used.
    optimizePackageImports: ["@hugeicons/core-free-icons"],
  },
};

export default nextConfig;
