import { NextRequest, NextResponse } from "next/server";
import {
  buildDriverScopedState,
  requireDriverRequest,
} from "@/lib/driverServerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireDriverRequest(req);
  if (!auth) {
    return NextResponse.json(
      { error: "Unauthorized: Driver sign-in required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const state = await buildDriverScopedState(auth.driver.id);
  if (!state) {
    return NextResponse.json(
      { error: "Driver profile not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(state, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
