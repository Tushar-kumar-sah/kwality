// Edge + Node compatible signed session token verification using Web Crypto API

export const ADMIN_COOKIE_NAME = "kwality_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface AdminSessionPayload {
  sub: string;
  role: "ADMIN";
  pwv: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface AdminAuthConfig {
  configured: boolean;
  hasPassword: boolean;
  hasPasswordHash: boolean;
  password: string;
  passwordHash: string;
  adminId: string;
  requiresId: boolean;
  explicitSecret: string;
}

export function getAdminEnvConfig(): AdminAuthConfig {
  const password = process.env.ADMIN_PASSWORD?.trim() || "";
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() || "";
  const adminId = (
    process.env.ADMIN_ID?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    ""
  ).toLowerCase();
  const explicitSecret = process.env.ADMIN_SESSION_SECRET?.trim() || "";
  const configured = Boolean(password || passwordHash);

  return {
    configured,
    hasPassword: Boolean(password),
    hasPasswordHash: Boolean(passwordHash),
    password,
    passwordHash,
    adminId,
    requiresId: Boolean(adminId),
    explicitSecret,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4;
  const padded = pad ? normalized + "=".repeat(4 - pad) : normalized;
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Bytes(input: string): Promise<Uint8Array<ArrayBuffer>> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return new Uint8Array(digest);
}

async function computePasswordVersion(
  cfg: AdminAuthConfig = getAdminEnvConfig()
): Promise<string> {
  if (!cfg.configured) return "";
  const material = cfg.passwordHash || cfg.password;
  const bytes = await sha256Bytes(`kwality-pwv-v1:${material}`);
  return Array.from(bytes.slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function getHmacKey(
  cfg: AdminAuthConfig = getAdminEnvConfig()
): Promise<CryptoKey | null> {
  if (!cfg.configured) return null;

  let secretMaterial = cfg.explicitSecret;
  if (!secretMaterial) {
    // Derive an instance-consistent high-entropy secret from private server-only credentials/env
    const entropy = [
      cfg.passwordHash || cfg.password,
      process.env.SUPABASE_SECRET_KEY || "",
      process.env.DATABASE_URL || "",
      process.env.STRIPE_SECRET_KEY || "",
    ].join("::");
    if (!entropy.replace(/:/g, "")) return null;
    secretMaterial = `derived:${entropy}`;
  }

  const keyBytes = await sha256Bytes(`kwality-session-key-v1:${secretMaterial}`);
  return crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signAdminSessionToken(
  subject: string,
  cfgOverride?: AdminAuthConfig
): Promise<string | null> {
  const cfg = cfgOverride ?? getAdminEnvConfig();
  if (!cfg.configured) return null;

  const key = await getHmacKey(cfg);
  const pwv = await computePasswordVersion(cfg);
  if (!key || !pwv) return null;

  const now = Math.floor(Date.now() / 1000);
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const jti = Array.from(nonceBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const payload: AdminSessionPayload = {
    sub: subject,
    role: "ADMIN",
    pwv,
    iat: now,
    exp: now + ADMIN_SESSION_TTL_SECONDS,
    jti,
  };

  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sig));

  return `${payloadB64}.${sigB64}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined | null,
  cfgOverride?: AdminAuthConfig
): Promise<AdminSessionPayload | null> {
  if (!token || typeof token !== "string") return null;

  const cfg = cfgOverride ?? getAdminEnvConfig();
  if (!cfg.configured) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;
  const key = await getHmacKey(cfg);
  if (!key) return null;

  try {
    const sigBytes = base64UrlToBytes(sigB64);
    const validSig = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      new TextEncoder().encode(payloadB64)
    );
    if (!validSig) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    const payload = JSON.parse(payloadJson) as Partial<AdminSessionPayload>;

    if (
      !payload ||
      payload.role !== "ADMIN" ||
      typeof payload.sub !== "string" ||
      typeof payload.exp !== "number" ||
      typeof payload.pwv !== "string"
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) return null;

    const expectedPwv = await computePasswordVersion(cfg);
    if (!expectedPwv || payload.pwv !== expectedPwv) {
      return null;
    }

    return payload as AdminSessionPayload;
  } catch {
    return null;
  }
}
