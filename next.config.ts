import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/*
 * Content Security Policy: only this site, Clerk and Convex may run scripts or be contacted.
 * Clerk's script host and Convex's deployment URL come from the environment, so nothing is
 * opened wider than the deployment needs. 'unsafe-inline' for scripts is needed by Next's
 * inline bootstrap without a nonce; 'unsafe-eval' only in development for fast refresh.
 */
function contentSecurityPolicy() {
  const convex = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  const convexWs = convex.replace(/^https:/, "wss:");
  const clerk = "https://*.clerk.accounts.dev https://*.clerk.com https://clerk.com";
  // Clerk's bot protection probes its own hosts on several ports.
  const clerkProbe = "https://*.protect.clerk.com:*";

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} ${clerk} https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://img.clerk.com",
    "font-src 'self'",
    `connect-src 'self' ${clerk} ${clerkProbe} ${convex} ${convexWs}`,
    "frame-src https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ]
    .join("; ")
    .replace(/\s{2,}/g, " ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  poweredByHeader: false,
  experimental: {
    // Tailwind keeps the CSS small, so inlining it removes a render-blocking request.
    inlineCss: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
