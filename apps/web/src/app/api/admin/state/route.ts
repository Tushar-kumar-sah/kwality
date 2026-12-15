import { NextRequest, NextResponse } from "next/server";
import { getFullDatabaseState } from "@kwality/shared/prisma";
import { requireAdminRequest } from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await requireAdminRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized: Admin authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const db = await getFullDatabaseState();
  return NextResponse.json(db, {
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
