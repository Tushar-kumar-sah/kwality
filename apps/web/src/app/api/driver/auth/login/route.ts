import { NextRequest, NextResponse } from "next/server";
import {
  authenticateDriverCredentials,
  buildDriverCookieOptions,
  checkDriverRateLimit,
  clearDriverRateLimit,
  getClientIp,
  recordFailedDriverLogin,
  signDriverSessionToken,
  verifySameOrigin,
} from "@/lib/driverServerAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 }
    );
  }

  const ip = getClientIp(req);
  const limit = checkDriverRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed sign-in attempts. Wait ${limit.retryAfterSec}s.`,
        retryAfterSec: limit.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let identifier = "";
  let pin = "";
  try {
    const body = (await req.json()) as {
      identifier?: unknown;
      phone?: unknown;
      driverId?: unknown;
      pin?: unknown;
    };
    identifier =
      typeof body.identifier === "string"
        ? body.identifier
        : typeof body.driverId === "string"
        ? body.driverId
        : typeof body.phone === "string"
        ? body.phone
        : "";
    pin = typeof body.pin === "string" ? body.pin : "";
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const result = await authenticateDriverCredentials(identifier, pin);
  if (!result.ok || !result.driver || !result.pinMaterial) {
    if (result.reason === "NOT_VERIFIED") {
      return NextResponse.json(
        {
          error:
            "Your driver profile is pending verification. Ask the Kwality manager to verify you.",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (result.reason === "NOT_CONFIGURED") {
      return NextResponse.json(
        { error: "Driver portal PIN is not configured yet for this driver." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const fail = recordFailedDriverLogin(ip);
    await new Promise((r) => setTimeout(r, 250));
    return NextResponse.json(
      {
        error: fail.locked
          ? `Too many failed attempts. Locked for ${fail.retryAfterSec}s.`
          : `Invalid Driver ID / phone or PIN (${fail.remainingAttempts} left).`,
      },
      {
        status: fail.locked ? 429 : 401,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  clearDriverRateLimit(ip);

  const token = signDriverSessionToken(result.driver.id, result.pinMaterial);
  if (!token) {
    return NextResponse.json(
      { error: "Unable to create driver session." },
      { status: 500 }
    );
  }

  const includeToken =
    req.headers.get("x-kwality-client")?.trim() === "driver-mobile";

  const res = NextResponse.json(
    includeToken
      ? { ok: true, driver: result.driver, token }
      : { ok: true, driver: result.driver },
    { headers: { "Cache-Control": "no-store" } }
  );

  const cookieOpts = buildDriverCookieOptions(req);
  res.cookies.set(cookieOpts.name, token, {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: cookieOpts.path,
    maxAge: cookieOpts.maxAge,
  });

  return res;
}
