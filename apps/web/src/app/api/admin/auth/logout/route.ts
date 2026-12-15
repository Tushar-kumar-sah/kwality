import { NextRequest, NextResponse } from "next/server";
import { buildAdminCookieOptions, verifySameOrigin } from "@/lib/adminServerAuth";
import { ADMIN_COOKIE_NAME } from "@/lib/adminToken";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 }
    );
  }

  const cookieOpts = buildAdminCookieOptions(req);
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: "/",
    maxAge: 0,
  });
  return res;
}
