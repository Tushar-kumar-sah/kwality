import { NextResponse } from "next/server";
import { readDatabase } from "@kwality/shared/store";

export async function GET() {
  const db = readDatabase();
  return NextResponse.json({
    branches: db.branches,
    menuItems: db.menuItems,
    coupons: db.coupons.filter((c) => c.active),
  });
}
