import { NextRequest, NextResponse } from "next/server";
import { getAdminEnvConfig } from "@/lib/adminToken";
import { requireAdminRequest } from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cfg = getAdminEnvConfig();
  const session = await requireAdminRequest(req);

  return NextResponse.json(
    {
      authenticated: Boolean(session),
      configured: cfg.configured,
      requiresEmail: cfg.requiresEmail,
      adminSub: session ? session.sub : null,
    },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    }
  );
}
