import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // Cloudinary's fixed-width loader is added with the Phase 4 media adapter.
    unoptimized: true
  }
};

export default nextConfig;