import type { NextConfig } from "next";

const FACADE = "https://toolscm.onrender.com";

/**
 * What a page may load. Everything comes from this site, with two exceptions
 * written on the tool pages and in the privacy policy: Supabase (accounts) and
 * staticimgly.com (the background-removal model, fetched only by those tools).
 * `wasm-unsafe-eval` and `blob:` are what WebAssembly and in-page workers need;
 * neither lets a page run text as JavaScript.
 */
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "https://*.supabase.co";
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  // Google and other sign-in providers host the account picture.
  "img-src 'self' data: blob: https://*.googleusercontent.com",
  "media-src 'self' blob:",
  "font-src 'self' data: blob:",
  `connect-src 'self' data: blob: https://staticimgly.com ${SUPABASE} ${SUPABASE.replace(/^http/, "ws")}`,
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: CSP },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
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
