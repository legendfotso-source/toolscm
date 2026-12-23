import type { NextConfig } from "next";

const FACADE = "https://toolscm.onrender.com";

const nextConfig: NextConfig = {
  // Only the access test sets this: it builds the site a second time WITH
  // accounts switched on, and must not overwrite the ordinary build the other
  // browser tests are about to serve. Unset, this is Next's own default.
  distDir: process.env.TOOLSCM_DIST_DIR || ".next",
  // The static front and the server are two builds of the same commit: same id.
  generateBuildId: async () => process.env.RENDER_GIT_COMMIT ?? null,
  experimental: { serverActions: { allowedOrigins: [new URL(FACADE).host] } },
  // The server is not the site's address: its home page leads to the front.
  async redirects() {
    return [{ source: "/", has: [{ type: "host", value: "toolscm-app.onrender.com" }], destination: `${FACADE}/`, permanent: false }];
  },
};

export default nextConfig;
