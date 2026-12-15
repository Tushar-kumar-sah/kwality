import { NextRequest, NextResponse } from "next/server";
import {
  requireAdminRequest,
  resolveEffectiveAdminConfig,
} from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const [cfg, session] = await Promise.all([
    resolveEffectiveAdminConfig(),
    requireAdminRequest(req),
  ]);

  return NextResponse.json(
    {
      authenticated: Boolean(session),
      configured: cfg.configured,
      requiresId: cfg.requiresId,
      adminSub: session ? session.sub : null,
    },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    }
  );
}
