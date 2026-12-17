import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  getAdminEnvConfig,
  verifyAdminSessionToken,
  type AdminAuthConfig,
  type AdminSessionPayload,
} from "./adminToken";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_TRACKED_IPS = 5000;

interface RateEntry {
  failures: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

const globalRateStore = globalThis as unknown as {
  __kwalityAdminLoginLimits?: Map<string, RateEntry>;
};

function getRateStore(): Map<string, RateEntry> {
  if (!globalRateStore.__kwalityAdminLoginLimits) {
    globalRateStore.__kwalityAdminLoginLimits = new Map();
  }
  return globalRateStore.__kwalityAdminLoginLimits;
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
  remainingAttempts: number;
} {
  const store = getRateStore();
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry) {
    return { allowed: true, retryAfterSec: 0, remainingAttempts: MAX_ATTEMPTS };
  }

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000),
      remainingAttempts: 0,
    };
  }

  if (now - entry.firstAttemptAt > WINDOW_MS) {
    store.delete(ip);
    return { allowed: true, retryAfterSec: 0, remainingAttempts: MAX_ATTEMPTS };
  }

  const remaining = Math.max(0, MAX_ATTEMPTS - entry.failures);
  return { allowed: remaining > 0, retryAfterSec: 0, remainingAttempts: remaining };
}

export function recordFailedLogin(ip: string): {
  locked: boolean;
  retryAfterSec: number;
  remainingAttempts: number;
} {
  const store = getRateStore();
  const now = Date.now();

  if (store.size >= MAX_TRACKED_IPS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }

  const existing = store.get(ip);
  let entry: RateEntry;
  if (!existing || now - existing.firstAttemptAt > WINDOW_MS) {
    entry = { failures: 1, firstAttemptAt: now, lockedUntil: 0 };
  } else {
    entry = { ...existing, failures: existing.failures + 1 };
  }

  if (entry.failures >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCK_MS;
    store.set(ip, entry);
    return {
      locked: true,
      retryAfterSec: Math.ceil(LOCK_MS / 1000),
      remainingAttempts: 0,
    };
  }

  store.set(ip, entry);
  return {
    locked: false,
    retryAfterSec: 0,
    remainingAttempts: MAX_ATTEMPTS - entry.failures,
  };
}

export function clearLoginRateLimit(ip: string) {
  getRateStore().delete(ip);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  // Compare fixed-length HMAC digests so length differences never leak via timing
  const key = crypto.randomBytes(32);
  const macA = crypto.createHmac("sha256", key).update(a).digest();
  const macB = crypto.createHmac("sha256", key).update(b).digest();
  return crypto.timingSafeEqual(macA, macB);
}

function verifyScryptHash(password: string, encodedHash: string): boolean {
  // Supports format: scrypt:<saltHex>:<derivedHex> or scrypt$<saltHex>$<derivedHex>
  const sep = encodedHash.includes(":") ? ":" : "$";
  const parts = encodedHash.split(sep);
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    if (expected.length === 0) return false;
    const derived = crypto.scryptSync(password, saltHex, expected.length);
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

const DB_CONFIG_CACHE_TTL_MS = 5000;

const globalConfigCache = globalThis as unknown as {
  __kwalityAdminDbConfigCache?: {
    value: AdminAuthConfig;
    expiresAt: number;
  };
};

export function clearAdminConfigCache() {
  globalConfigCache.__kwalityAdminDbConfigCache = undefined;
}

export async function resolveEffectiveAdminConfig(options?: {
  bypassCache?: boolean;
}): Promise<AdminAuthConfig> {
  const envCfg = getAdminEnvConfig();
  if (envCfg.configured) {
    return envCfg;
  }

  const now = Date.now();
  const cached = globalConfigCache.__kwalityAdminDbConfigCache;
  if (!options?.bypassCache && cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const rows = await prisma.$queryRaw<
      Array<{ adminId: string; passwordHash: string; active: boolean }>
    >`
      SELECT "adminId", "passwordHash", "active"
      FROM "AdminAccess"
      WHERE "id" = 'primary' AND "active" = true
      LIMIT 1
    `;

    const row = rows[0];
    if (row && row.active && row.passwordHash?.trim()) {
      const cleanId = row.adminId?.trim().toLowerCase() || "";
      const dbCfg: AdminAuthConfig = {
        configured: true,
        hasPassword: false,
        hasPasswordHash: true,
        password: "",
        passwordHash: row.passwordHash.trim(),
        adminId: cleanId,
        requiresId: Boolean(cleanId),
        explicitSecret: envCfg.explicitSecret,
      };
      globalConfigCache.__kwalityAdminDbConfigCache = {
        value: dbCfg,
        expiresAt: now + DB_CONFIG_CACHE_TTL_MS,
      };
      return dbCfg;
    }
    // Query succeeded with no active DB record: cache negative result briefly and fail closed
    globalConfigCache.__kwalityAdminDbConfigCache = {
      value: envCfg,
      expiresAt: now + DB_CONFIG_CACHE_TTL_MS,
    };
    return envCfg;
  } catch (err) {
    console.error("Failed to load AdminAccess record from database:", err);
    // Do not cache transient DB errors so the next request can recover immediately
    return envCfg;
  }
}

export async function verifyAdminCredentials(
  idInput: string | undefined,
  passwordInput: string,
  cfgOverride?: AdminAuthConfig
): Promise<{ ok: boolean; subject: string }> {
  const cfg = cfgOverride ?? (await resolveEffectiveAdminConfig({ bypassCache: true }));
  if (!cfg.configured || !passwordInput) {
    return { ok: false, subject: "" };
  }

  if (cfg.requiresId) {
    const cleanId = (idInput || "").trim().toLowerCase();
    if (!cleanId || !timingSafeCompareStrings(cleanId, cfg.adminId)) {
      // Perform dummy work so failure timing stays indistinguishable
      timingSafeCompareStrings(passwordInput, "dummy-constant-timing-pad");
      return { ok: false, subject: "" };
    }
  }

  let passwordMatch = false;
  if (cfg.hasPasswordHash) {
    passwordMatch = verifyScryptHash(passwordInput, cfg.passwordHash);
  } else if (cfg.hasPassword) {
    passwordMatch = timingSafeCompareStrings(passwordInput, cfg.password);
  }

  if (!passwordMatch) {
    return { ok: false, subject: "" };
  }

  const subject = cfg.requiresId
    ? cfg.adminId
    : (idInput || "").trim().toLowerCase() || "admin";
  return { ok: true, subject };
}

function extractBearerToken(req: NextRequest): string | undefined {
  const auth = req.headers.get("authorization");
  if (!auth) return undefined;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

export function verifySameOrigin(req: NextRequest): boolean {
  // Explicit Authorization Bearer requests are immune to ambient browser cookie CSRF
  if (extractBearerToken(req)) {
    return true;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host");

  if (!host) return false;

  const matchesHost = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      return parsed.host === host;
    } catch {
      return false;
    }
  };

  if (origin) return matchesHost(origin);
  if (referer) return matchesHost(referer);
  // Allow same-origin requests with Sec-Fetch-Site: same-origin or non-browser direct curl with no Origin header only when cookie is already verified
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }
  return true;
}

export async function requireAdminRequest(
  req: NextRequest
): Promise<AdminSessionPayload | null> {
  const token =
    req.cookies.get(ADMIN_COOKIE_NAME)?.value || extractBearerToken(req);
  if (!token) return null;
  const cfg = await resolveEffectiveAdminConfig();
  return verifyAdminSessionToken(token, cfg);
}

export async function getServerAdminSession(): Promise<AdminSessionPayload | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  const cfg = await resolveEffectiveAdminConfig();
  return verifyAdminSessionToken(token, cfg);
}

export function buildAdminCookieOptions(req?: NextRequest) {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    req?.nextUrl.protocol === "https:" ||
    process.env.NODE_ENV === "production";

  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: Boolean(isHttps && !req?.nextUrl.hostname?.includes("localhost") && req?.nextUrl.hostname !== "127.0.0.1"),
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  };
}
