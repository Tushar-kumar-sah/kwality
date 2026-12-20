import crypto from "node:crypto";

function getTrackingSecret(): string {
  const explicit =
    process.env.ORDER_TRACKING_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit) return `kwality-track-v1:${explicit}`;

  const derived = [
    process.env.SUPABASE_SECRET_KEY || "",
    process.env.STRIPE_SECRET_KEY || "",
    process.env.DATABASE_URL || "",
    process.env.ADMIN_PASSWORD || "",
  ].join("::");
  if (derived.replace(/:/g, "")) {
    return `kwality-track-v1:derived:${derived}`;
  }

  return "kwality-track-v1:ephemeral-local-dev";
}

export function createOrderTrackingToken(
  orderId: string,
  orderNumber: string
): string {
  const normalizedNum = orderNumber.trim().toUpperCase();
  const key = crypto.createHash("sha256").update(getTrackingSecret()).digest();
  const sig = crypto
    .createHmac("sha256", key)
    .update(`${orderId}:${normalizedNum}`)
    .digest("base64url");
  return sig.slice(0, 32);
}

export function verifyOrderTrackingToken(
  token: string | null | undefined,
  orderId: string,
  orderNumber: string
): boolean {
  if (!token || typeof token !== "string") return false;
  const expected = createOrderTrackingToken(orderId, orderNumber);
  const a = Buffer.from(token.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function normalizePhoneDigits(value: string | null | undefined): string {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return digits.slice(1);
  }
  return digits;
}

export function phonesMatchForTracking(
  orderPhone: string | null | undefined,
  inputPhone: string | null | undefined
): boolean {
  const expected = normalizePhoneDigits(orderPhone);
  const provided = normalizePhoneDigits(inputPhone);
  if (!expected || provided.length < 7) return false;
  if (expected.length >= 10 && provided.length >= 10) {
    return expected.slice(-10) === provided.slice(-10);
  }
  return expected === provided;
}
