import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Unoptimized images keeps the app ready for Capacitor static/hybrid wrapping
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
