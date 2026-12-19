import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function resolvePrismaClientDir(): string | null {
  try {
    const clientEntry = require.resolve("@prisma/client", {
      paths: [path.resolve(__dirname, "../../packages/shared"), __dirname],
    });
    const dotPrismaClient = path.resolve(
      path.dirname(clientEntry),
      "../../.prisma/client"
    );
    return fs.existsSync(dotPrismaClient) ? dotPrismaClient : null;
  } catch {
    return null;
  }
}

function copyPrismaEnginesToDir(targetDir: string) {
  const sourceDir = resolvePrismaClientDir();
  if (!sourceDir) return;
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of fs.readdirSync(sourceDir)) {
    if (file.endsWith(".node") || file === "schema.prisma") {
      fs.copyFileSync(path.join(sourceDir, file), path.join(targetDir, file));
    }
  }
}

// Stage Prisma engines into apps/web/.prisma/client so Vercel NFT & Prisma fallback paths always locate rhel-openssl-3.0.x
copyPrismaEnginesToDir(path.join(__dirname, ".prisma/client"));

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  transpilePackages: ["@kwality/shared"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  outputFileTracingIncludes: {
    "/**/*": [
      "./.prisma/client/**/*",
      "../../node_modules/.pnpm/@prisma+client*/node_modules/.prisma/client/**/*",
      "../../node_modules/.prisma/client/**/*",
      "../../packages/shared/node_modules/.prisma/client/**/*",
    ],
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    const adminSecurityHeaders = [
      {
        key: "X-Robots-Tag",
        value: "noindex, nofollow, noarchive, nosnippet",
      },
      {
        key: "Cache-Control",
        value: "private, no-store, max-age=0, must-revalidate",
      },
      {
        key: "Pragma",
        value: "no-cache",
      },
      {
        key: "X-Frame-Options",
        value: "DENY",
      },
      {
        key: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        key: "Referrer-Policy",
        value: "same-origin",
      },
    ];
    return [
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        source: "/admin",
        headers: adminSecurityHeaders,
      },
      {
        source: "/admin/:path*",
        headers: adminSecurityHeaders,
      },
      {
        source: "/api/admin/:path*",
        headers: adminSecurityHeaders,
      },
    ];
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.plugins.push({
        apply(compiler: {
          hooks: {
            afterEmit: {
              tap: (name: string, fn: () => void) => void;
            };
          };
          outputPath: string;
        }) {
          compiler.hooks.afterEmit.tap("CopyPrismaEnginesPlugin", () => {
            copyPrismaEnginesToDir(path.join(__dirname, ".prisma/client"));
            if (compiler.outputPath) {
              copyPrismaEnginesToDir(compiler.outputPath);
              copyPrismaEnginesToDir(path.join(compiler.outputPath, "chunks"));
            }
          });
        },
      });
    }
    return config;
  },
};

export default nextConfig;
