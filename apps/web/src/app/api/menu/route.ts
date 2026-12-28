import { NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const [branches, menuItems, coupons] = await Promise.all([
    prisma.branch.findMany(),
    prisma.menuItem.findMany(),
    prisma.coupon.findMany({ where: { active: true } }),
  ]);

  return NextResponse.json(
    { branches, menuItems, coupons },
    {
      headers: {
        ...CORS_HEADERS,
        // Cache at Vercel CDN edge for 60s and serve stale while revalidating for 5m
        // Cuts repeat /api/menu loads from ~4s cold Postgres round-trips to ~50ms.
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
