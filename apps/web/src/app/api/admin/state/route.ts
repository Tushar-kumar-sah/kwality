import { NextResponse } from "next/server";
import { getFullDatabaseState } from "@kwality/shared/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getFullDatabaseState();
  return NextResponse.json(db);
}
