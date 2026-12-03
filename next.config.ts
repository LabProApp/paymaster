import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is entirely auth-gated and per-request (dashboard, employees,
  // company settings all read the signed-in user's session), so there is no
  // meaningful static shell to prerender. Cache Components/PPR is disabled
  // rather than annotating every page with Suspense boundaries for no benefit.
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
