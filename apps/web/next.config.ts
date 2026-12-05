import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@kwality/shared"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
