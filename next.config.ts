import type { NextConfig } from "next";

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
};

export default nextConfig;
