import crypto from "node:crypto";

// =============================================================================
// Firebase Cloud Messaging (FCM) HTTP v1 Sender — Zero extra npm dependencies
// Works natively on Vercel serverless with cold starts < 5 ms.
//
// Configure EITHER:
//   FIREBASE_SERVICE_ACCOUNT_JSON='{"project_id":"...","client_email":"...","private_key":"..."}'
// OR individual vars:
//   FIREBASE_PROJECT_ID=...
//   FIREBASE_CLIENT_EMAIL=...
//   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
// =============================================================================

interface FirebaseServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface FcmNotificationInput {
  token: string;
  title: string;
  body: string;
  channelId?: string;
  sound?: "default";
  priority?: "HIGH" | "NORMAL";
  data?: Record<string, unknown>;
}

export interface FcmSendResult {
  sent: number;
  failed: number;
  unregisteredTokens: string[];
}

interface CachedAccessToken {
  accessToken: string;
  expiresAtMs: number;
  clientEmail: string;
}

let cachedToken: CachedAccessToken | null = null;

function resolveFirebaseConfig(): FirebaseServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id.trim(),
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch (err) {
      console.error("Invalid FIREBASE_SERVICE_ACCOUNT_JSON:", err);
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (!projectId || !clientEmail || !privateKeyRaw) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey: privateKeyRaw.replace(/\\n/g, "\n"),
  };
}

export function isFirebaseConfigured(): boolean {
  return resolveFirebaseConfig() !== null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function getGoogleOAuthToken(
  cfg: FirebaseServiceAccount
): Promise<string | null> {
  const nowMs = Date.now();
  if (
    cachedToken &&
    cachedToken.clientEmail === cfg.clientEmail &&
    cachedToken.expiresAtMs > nowMs + 60_000
  ) {
    return cachedToken.accessToken;
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }).toString(),
      cache: "no-store",
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error("FCM OAuth token exchange failed:", res.status, txt);
      return null;
    }

    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return null;

    cachedToken = {
      accessToken: json.access_token,
      expiresAtMs: nowMs + (json.expires_in ?? 3600) * 1000,
      clientEmail: cfg.clientEmail,
    };
    return cachedToken.accessToken;
  } catch (err) {
    console.error("FCM OAuth token error:", err);
    return null;
  }
}

function stringifyFcmData(
  data?: Record<string, unknown>
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!data) return out;
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue;
    out[k] = typeof v === "string" ? v : JSON.stringify(v);
  }
  return out;
}

/**
 * Sends one or more push notifications directly via Firebase Cloud Messaging HTTP v1.
 * Includes Android high-priority buzz/vibration settings and iOS time-sensitive sound.
 */
export async function sendFcmMessages(
  messages: FcmNotificationInput[]
): Promise<FcmSendResult> {
  const result: FcmSendResult = {
    sent: 0,
    failed: 0,
    unregisteredTokens: [],
  };
  if (messages.length === 0) return result;

  const cfg = resolveFirebaseConfig();
  if (!cfg) {
    console.warn(
      "Firebase Cloud Messaging not configured (set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY)."
    );
    result.failed = messages.length;
    return result;
  }

  const accessToken = await getGoogleOAuthToken(cfg);
  if (!accessToken) {
    result.failed = messages.length;
    return result;
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/messages:send`;

  await Promise.all(
    messages.map(async (msg) => {
      try {
        const body = {
          message: {
            token: msg.token,
            notification: {
              title: msg.title,
              body: msg.body,
            },
            data: stringifyFcmData(msg.data),
            android: {
              priority: msg.priority ?? "HIGH",
              notification: {
                channel_id: msg.channelId ?? "kwality-driver-orders",
                sound: msg.sound ?? "default",
                default_vibrate_timings: false,
                vibrate_timings: ["0s", "0.5s", "0.18s", "0.5s", "0.18s", "0.7s"],
                notification_priority: "PRIORITY_MAX",
                visibility: "PUBLIC",
              },
            },
            apns: {
              headers: {
                "apns-priority": "10",
              },
              payload: {
                aps: {
                  sound: msg.sound ?? "default",
                  badge: 1,
                  "interruption-level": "time-sensitive",
                },
              },
            },
          },
        };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          cache: "no-store",
        });

        if (res.ok) {
          result.sent += 1;
          return;
        }

        result.failed += 1;
        const errText = await res.text().catch(() => "");
        if (
          res.status === 404 ||
          errText.includes("UNREGISTERED") ||
          errText.includes("registration-token-not-registered")
        ) {
          result.unregisteredTokens.push(msg.token);
        } else {
          console.error("FCM send failed:", res.status, errText);
        }
      } catch (err) {
        result.failed += 1;
        console.error("FCM fetch error:", err);
      }
    })
  );

  return result;
}
