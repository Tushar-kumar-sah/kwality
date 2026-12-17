import { NextRequest, NextResponse } from "next/server";
import { requireDriverRequest } from "@/lib/driverServerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireDriverRequest(req);
  return NextResponse.json(
    {
      authenticated: Boolean(auth),
      driver: auth ? auth.driver : null,
    },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}
