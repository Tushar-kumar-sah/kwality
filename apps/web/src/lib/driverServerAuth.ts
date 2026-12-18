import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  buildAdminCookieOptions,
  getClientIp,
  verifySameOrigin,
} from "./adminServerAuth";

export const DRIVER_COOKIE_NAME = "kwality_driver_session";
export const DRIVER_SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface DriverSessionPayload {
  sub: string;
  role: "DRIVER";
  pv: string;
  iat: number;
  exp: number;
  jti: string;
}

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

interface RateEntry {
  failures: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

const globalDriverLimits = globalThis as unknown as {
  __kwalityDriverLoginLimits?: Map<string, RateEntry>;
};

function getDriverRateStore(): Map<string, RateEntry> {
  if (!globalDriverLimits.__kwalityDriverLoginLimits) {
    globalDriverLimits.__kwalityDriverLoginLimits = new Map();
  }
  return globalDriverLimits.__kwalityDriverLoginLimits;
}

export function checkDriverRateLimit(ip: string) {
  const store = getDriverRateStore();
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry) return { allowed: true, retryAfterSec: 0, remainingAttempts: MAX_ATTEMPTS };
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

export function recordFailedDriverLogin(ip: string) {
  const store = getDriverRateStore();
  const now = Date.now();
  const existing = store.get(ip);
  const entry: RateEntry =
    !existing || now - existing.firstAttemptAt > WINDOW_MS
      ? { failures: 1, firstAttemptAt: now, lockedUntil: 0 }
      : { ...existing, failures: existing.failures + 1 };

  if (entry.failures >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCK_MS;
    store.set(ip, entry);
    return { locked: true, retryAfterSec: Math.ceil(LOCK_MS / 1000), remainingAttempts: 0 };
  }
  store.set(ip, entry);
  return { locked: false, retryAfterSec: 0, remainingAttempts: MAX_ATTEMPTS - entry.failures };
}

export function clearDriverRateLimit(ip: string) {
  getDriverRateStore().delete(ip);
}

function normalizeDigits(val: string): string {
  return val.replace(/\D/g, "");
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const key = crypto.randomBytes(32);
  const macA = crypto.createHmac("sha256", key).update(a).digest();
  const macB = crypto.createHmac("sha256", key).update(b).digest();
  return crypto.timingSafeEqual(macA, macB);
}

function verifyScryptHash(secret: string, encodedHash: string): boolean {
  const sep = encodedHash.includes(":") ? ":" : "$";
  const parts = encodedHash.split(sep);
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    if (expected.length === 0) return false;
    const derived = crypto.scryptSync(secret, saltHex, expected.length);
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getDriverSigningKey(pinMaterial: string): Buffer | null {
  const entropy = [
    process.env.DRIVER_SESSION_SECRET || "",
    process.env.ADMIN_SESSION_SECRET || "",
    pinMaterial,
    process.env.SUPABASE_SECRET_KEY || "",
    process.env.DATABASE_URL || "",
    process.env.STRIPE_SECRET_KEY || "",
  ].join("::");
  if (!entropy.replace(/:/g, "")) return null;
  return crypto
    .createHash("sha256")
    .update(`kwality-driver-session-v1:${entropy}`)
    .digest();
}

function computePinVersion(pinMaterial: string): string {
  return crypto
    .createHash("sha256")
    .update(`kwality-driver-pv-v1:${pinMaterial}`)
    .digest("hex")
    .slice(0, 16);
}

async function resolveDriverPinMaterial(driverId: string): Promise<string | null> {
  const envPin = process.env.DRIVER_PORTAL_PIN?.trim();
  if (envPin) return `env:${envPin}`;

  try {
    const rows = await prisma.$queryRaw<
      Array<{ pinHash: string; active: boolean }>
    >`
      SELECT "pinHash", "active"
      FROM "DriverAccess"
      WHERE "driverId" = ${driverId} AND "active" = true
      LIMIT 1
    `;
    const row = rows[0];
    if (row && row.active && row.pinHash?.trim()) {
      return row.pinHash.trim();
    }
  } catch (err) {
    console.error("Failed to read DriverAccess record:", err);
  }
  return null;
}

export async function authenticateDriverCredentials(
  identifierInput: string,
  pinInput: string
): Promise<{
  ok: boolean;
  reason?: "MISSING_INPUT" | "NOT_VERIFIED" | "NOT_CONFIGURED" | "INVALID";
  driver?: Awaited<ReturnType<typeof prisma.driver.findUnique>>;
  pinMaterial?: string;
}> {
  const cleanId = identifierInput.trim();
  const cleanPin = pinInput.trim();
  if (!cleanId || !cleanPin) {
    return { ok: false, reason: "MISSING_INPUT" };
  }

  const allDrivers = await prisma.driver.findMany();
  const inputLower = cleanId.toLowerCase();
  const inputDigits = normalizeDigits(cleanId);

  const matched = allDrivers.find((d) => {
    if (d.id.toLowerCase() === inputLower) return true;
    if (inputDigits.length >= 7 && normalizeDigits(d.phone) === inputDigits) {
      return true;
    }
    if (
      inputDigits.length === 10 &&
      normalizeDigits(d.phone).slice(-10) === inputDigits
    ) {
      return true;
    }
    return false;
  });

  if (!matched) {
    timingSafeCompareStrings(cleanPin, "0000");
    return { ok: false, reason: "INVALID" };
  }

  if (!matched.verified) {
    return { ok: false, reason: "NOT_VERIFIED" };
  }

  const pinMaterial = await resolveDriverPinMaterial(matched.id);
  if (!pinMaterial) {
    return { ok: false, reason: "NOT_CONFIGURED" };
  }

  const pinOk = pinMaterial.startsWith("env:")
    ? timingSafeCompareStrings(cleanPin, pinMaterial.slice(4))
    : verifyScryptHash(cleanPin, pinMaterial);

  if (!pinOk) {
    return { ok: false, reason: "INVALID" };
  }

  return { ok: true, driver: matched, pinMaterial };
}

export function signDriverSessionToken(
  driverId: string,
  pinMaterial: string
): string | null {
  const key = getDriverSigningKey(pinMaterial);
  if (!key) return null;

  const now = Math.floor(Date.now() / 1000);
  const payload: DriverSessionPayload = {
    sub: driverId,
    role: "DRIVER",
    pv: computePinVersion(pinMaterial),
    iat: now,
    exp: now + DRIVER_SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString("hex"),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", key)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function extractDriverBearer(req: NextRequest): string | undefined {
  const auth = req.headers.get("authorization");
  if (!auth) return undefined;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || undefined;
}

export async function requireDriverRequest(req: NextRequest) {
  const token =
    req.cookies.get(DRIVER_COOKIE_NAME)?.value || extractDriverBearer(req);
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;
  let parsed: Partial<DriverSessionPayload>;
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<DriverSessionPayload>;
  } catch {
    return null;
  }

  if (
    !parsed ||
    parsed.role !== "DRIVER" ||
    typeof parsed.sub !== "string" ||
    typeof parsed.exp !== "number" ||
    typeof parsed.pv !== "string"
  ) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (parsed.exp <= now) return null;

  const driver = await prisma.driver.findUnique({ where: { id: parsed.sub } });
  if (!driver || !driver.verified) return null;

  const pinMaterial = await resolveDriverPinMaterial(driver.id);
  if (!pinMaterial) return null;

  const key = getDriverSigningKey(pinMaterial);
  if (!key) return null;

  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(payloadB64)
    .digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, "base64url");
  } catch {
    return null;
  }

  if (
    expectedSig.length !== providedSig.length ||
    !crypto.timingSafeEqual(expectedSig, providedSig)
  ) {
    return null;
  }

  if (parsed.pv !== computePinVersion(pinMaterial)) {
    return null;
  }

  return { session: parsed as DriverSessionPayload, driver };
}

export function buildDriverCookieOptions(req?: NextRequest) {
  const base = buildAdminCookieOptions(req);
  return {
    ...base,
    name: DRIVER_COOKIE_NAME,
    maxAge: DRIVER_SESSION_TTL_SECONDS,
  };
}

export async function buildDriverScopedState(driverId: string) {
  const [driver, branches, orders] = await Promise.all([
    prisma.driver.findUnique({ where: { id: driverId } }),
    prisma.branch.findMany({ orderBy: { id: "asc" } }),
    prisma.order.findMany({
      where: { orderType: "DELIVERY" },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  if (!driver) return null;

  const sanitize = (o: (typeof orders)[number]) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    branchId: o.branchId,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    orderType: o.orderType,
    deliveryAddress: o.deliveryAddress,
    deliveryLat: o.deliveryLat ?? undefined,
    deliveryLng: o.deliveryLng ?? undefined,
    deliveryInstructions: o.deliveryInstructions ?? undefined,
    scheduledTime: o.scheduledTime,
    items: o.items.map((it) => ({
      menuItemId: it.menuItemId,
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      variation: it.variation ?? undefined,
      addons: it.addons,
      spiceLevel: it.spiceLevel ?? undefined,
      specialInstructions: it.specialInstructions ?? undefined,
    })),
    subtotal: o.subtotal,
    tax: o.tax,
    deliveryFee: o.deliveryFee,
    discount: o.discount,
    total: o.total,
    status: o.status,
    driverId: o.driverId ?? undefined,
    driverName: o.driverName ?? undefined,
    notes: o.notes ?? undefined,
    pickedUpAt: o.pickedUpAt ? o.pickedUpAt.toISOString() : undefined,
    deliveredAt: o.deliveredAt ? o.deliveredAt.toISOString() : undefined,
    deliveryPhotoUrl: o.deliveryPhotoUrl ?? undefined,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  });

  const activeStatuses = new Set([
    "DRIVER_ASSIGNED",
    "PICKED_UP",
    "OUT_FOR_DELIVERY",
    "ACCEPTED",
    "PREPARING",
    "READY",
    "PAID",
  ]);
  const completedStatuses = new Set(["DELIVERED", "COMPLETED"]);
  const claimableStatuses = new Set(["PAID", "ACCEPTED", "PREPARING", "READY"]);

  const assignedOrders = orders
    .filter((o) => o.driverId === driver.id && activeStatuses.has(o.status))
    .map(sanitize);

  const openQueueOrders = orders
    .filter((o) => !o.driverId && claimableStatuses.has(o.status))
    .map(sanitize);

  const recentCompletedOrders = orders
    .filter((o) => o.driverId === driver.id && completedStatuses.has(o.status))
    .slice(0, 20)
    .map(sanitize);

  return {
    driver,
    branches,
    assignedOrders,
    openQueueOrders,
    recentCompletedOrders,
  };
}

export { getClientIp, verifySameOrigin };
