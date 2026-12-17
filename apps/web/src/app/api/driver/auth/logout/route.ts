import { NextRequest, NextResponse } from "next/server";
import { buildDriverCookieOptions, DRIVER_COOKIE_NAME } from "@/lib/driverServerAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const cookieOpts = buildDriverCookieOptions(req);
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.set(DRIVER_COOKIE_NAME, "", {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: cookieOpts.path,
    maxAge: 0,
  });
  return res;
}
