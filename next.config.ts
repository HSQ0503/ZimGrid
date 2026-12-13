import type { NextConfig } from "next";
import { origin, pages } from "./src/lib/site";

const nextConfig: NextConfig = {
  // Only redirect public pages. Vercel Cron must reach /api/collect directly.
  async redirects() {
    return Object.keys(pages).map((path) => ({
      source: path,
      has: [{ type: "host" as const, value: "zimgrid\\.vercel\\.app" }],
      destination: origin + path,
      permanent: true,
    }));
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
