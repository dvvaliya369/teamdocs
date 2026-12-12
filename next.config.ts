import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every route in this app is authenticated and request-dependent, so there is
  // nothing worth prerendering. Cache Components would only add Suspense
  // requirements around every cookie read. Classic dynamic rendering is the
  // predictable choice at this scope.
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
