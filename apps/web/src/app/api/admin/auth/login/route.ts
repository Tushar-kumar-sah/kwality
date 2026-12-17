import { NextRequest, NextResponse } from "next/server";
import { signAdminSessionToken } from "@/lib/adminToken";
import {
  buildAdminCookieOptions,
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLogin,
  resolveEffectiveAdminConfig,
  verifyAdminCredentials,
  verifySameOrigin,
} from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 }
    );
  }

  const cfg = await resolveEffectiveAdminConfig({ bypassCache: true });
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Admin portal is locked: ADMIN_PASSWORD is not configured in server environment variables.",
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed sign-in attempts. Please wait ${limit.retryAfterSec} seconds and try again.`,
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

  let adminId: string | undefined;
  let password = "";
  try {
    const body = (await req.json()) as {
      adminId?: unknown;
      email?: unknown;
      password?: unknown;
    };
    adminId =
      typeof body.adminId === "string"
        ? body.adminId
        : typeof body.email === "string"
        ? body.email
        : undefined;
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const auth = await verifyAdminCredentials(adminId, password, cfg);
  if (!auth.ok) {
    const failState = recordFailedLogin(ip);
    // Small constant delay on failed attempts to slow automated password guessing
    await new Promise((r) => setTimeout(r, 250));

    if (failState.locked) {
      return NextResponse.json(
        {
          error: `Too many failed attempts. Access locked for ${failState.retryAfterSec} seconds.`,
          retryAfterSec: failState.retryAfterSec,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(failState.retryAfterSec),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    return NextResponse.json(
      {
        error: `Invalid admin credentials (${failState.remainingAttempts} attempt${
          failState.remainingAttempts === 1 ? "" : "s"
        } remaining).`,
        remainingAttempts: failState.remainingAttempts,
      },
      {
        status: 401,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  clearLoginRateLimit(ip);

  const token = await signAdminSessionToken(auth.subject, cfg);
  if (!token) {
    return NextResponse.json(
      { error: "Unable to issue admin session token." },
      { status: 500 }
    );
  }

  const includeBearerToken =
    req.headers.get("x-kwality-client")?.trim() === "owner-mobile";

  const res = NextResponse.json(
    includeBearerToken
      ? { ok: true, subject: auth.subject, token }
      : { ok: true, subject: auth.subject },
    { headers: { "Cache-Control": "no-store" } }
  );
  const cookieOpts = buildAdminCookieOptions(req);
  res.cookies.set(cookieOpts.name, token, {
    httpOnly: cookieOpts.httpOnly,
    sameSite: cookieOpts.sameSite,
    secure: cookieOpts.secure,
    path: cookieOpts.path,
    maxAge: cookieOpts.maxAge,
  });

  return res;
}
