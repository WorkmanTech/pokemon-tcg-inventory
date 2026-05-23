import type { NextConfig } from "next";

// CSP shipped as Report-Only on first rollout: any source the policy blocks
// surfaces in the browser console without breaking hydration. Promote to the
// enforced `Content-Security-Policy` header once violations are clean.
const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://images.pokemontcg.io https://images.scrydex.com https://*.public.blob.vercel-storage.com",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
];

const securityHeaders = [
  {
    key: "Content-Security-Policy-Report-Only",
    value: CSP_DIRECTIVES.join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Native module (NAPI-RS) — keep it as a runtime require rather than letting
  // the bundler try to inline platform-specific .node binaries.
  serverExternalPackages: ["@node-rs/argon2"],
  images: {
    remotePatterns: [
      // pokemontcg.io catalog imagery
      { protocol: "https", hostname: "images.pokemontcg.io" },
      // pokemontcg.io now serves newer-set imagery via scrydex
      { protocol: "https", hostname: "images.scrydex.com" },
      // Vercel Blob uploads (your photos of physical copies)
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
