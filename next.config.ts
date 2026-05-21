import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // pokemontcg.io catalog imagery
      { protocol: "https", hostname: "images.pokemontcg.io" },
      // Vercel Blob uploads (your photos of physical copies)
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
