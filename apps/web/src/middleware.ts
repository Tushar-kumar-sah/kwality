import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from "./lib/adminToken";

const PUBLIC_ADMIN_ROUTES = new Set([
  "/admin/login",
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
  "/api/admin/auth/session",
]);

function applyAdminSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  res.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.headers.set("Pragma", "no-cache");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "same-origin");
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = await verifyAdminSessionToken(token);

  if (pathname === "/admin/login") {
    if (session) {
      const target = new URL("/admin", req.url);
      return applyAdminSecurityHeaders(NextResponse.redirect(target));
    }
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  if (PUBLIC_ADMIN_ROUTES.has(pathname)) {
    return applyAdminSecurityHeaders(NextResponse.next());
  }

  if (!session) {
    if (pathname.startsWith("/api/admin")) {
      return applyAdminSecurityHeaders(
        NextResponse.json(
          { error: "Unauthorized: Admin authentication required." },
          { status: 401 }
        )
      );
    }

    const loginUrl = new URL("/admin/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return applyAdminSecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return applyAdminSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
