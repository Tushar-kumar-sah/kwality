import { NextResponse } from "next/server";
import { readDatabase } from "@kwality/shared/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = readDatabase();
  return NextResponse.json(db);
}
