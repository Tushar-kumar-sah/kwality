import { NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [branches, menuItems, coupons] = await Promise.all([
    prisma.branch.findMany(),
    prisma.menuItem.findMany(),
    prisma.coupon.findMany({ where: { active: true } }),
  ]);

  return NextResponse.json({ branches, menuItems, coupons });
}
