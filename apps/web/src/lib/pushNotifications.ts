import { prisma } from "@kwality/shared/prisma";
import {
  sendFcmMessages,
  type FcmNotificationInput,
} from "@/lib/firebaseMessaging";

const FCM_TOKEN_PREFIX = "fcm:";

interface ExpoPushMessage {
  to: string;
  sound?: "default";
  priority?: "default" | "normal" | "high";
  channelId?: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

async function sendExpoPushMessages(messages: ExpoPushMessage[]) {
  if (messages.length === 0) return;
  const chunks: ExpoPushMessage[][] = [];
  for (let i = 0; i < messages.length; i += 90) {
    chunks.push(messages.slice(i, i + 90));
  }

  for (const chunk of chunks) {
    try {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(chunk),
      });
    } catch (err) {
      console.error("Expo push delivery failed:", err);
    }
  }
}

/**
 * Dispatches notifications to all stored device tokens:
 * - Native Firebase Cloud Messaging (`fcm:...`) -> FCM HTTP v1 (primary)
 * - Legacy Expo Go tokens (`ExponentPushToken[...]`) -> Expo Push fallback
 * Automatically removes unregistered FCM tokens from PostgreSQL.
 */
async function dispatchToStoredTokens(
  rawTokens: string[],
  opts: {
    title: string;
    body: string;
    channelId: string;
    data?: Record<string, unknown>;
  }
) {
  const uniqueTokens = Array.from(new Set(rawTokens.filter(Boolean)));
  if (uniqueTokens.length === 0) return;

  const fcmMessages: FcmNotificationInput[] = [];
  const expoMessages: ExpoPushMessage[] = [];

  for (const stored of uniqueTokens) {
    if (stored.startsWith(FCM_TOKEN_PREFIX)) {
      const bareToken = stored.slice(FCM_TOKEN_PREFIX.length).trim();
      if (!bareToken) continue;
      fcmMessages.push({
        token: bareToken,
        title: opts.title,
        body: opts.body,
        channelId: opts.channelId,
        sound: "default",
        priority: "HIGH",
        data: opts.data,
      });
    } else if (stored.startsWith("ExponentPushToken[")) {
      expoMessages.push({
        to: stored,
        sound: "default",
        priority: "high",
        channelId: opts.channelId,
        title: opts.title,
        body: opts.body,
        data: opts.data,
      });
    }
  }

  const [fcmResult] = await Promise.all([
    sendFcmMessages(fcmMessages),
    sendExpoPushMessages(expoMessages),
  ]);

  if (fcmResult.unregisteredTokens.length > 0) {
    const staleStored = fcmResult.unregisteredTokens.map(
      (t) => `${FCM_TOKEN_PREFIX}${t}`
    );
    await prisma.devicePushToken
      .deleteMany({
        where: { expoPushToken: { in: staleStored } },
      })
      .catch((err) => console.error("Failed pruning stale FCM tokens:", err));
  }
}

export async function notifyOwners(
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  try {
    const rows = await prisma.$queryRaw<Array<{ expoPushToken: string }>>`
      SELECT "expoPushToken"
      FROM "DevicePushToken"
      WHERE "role" = 'OWNER'
    `;
    await dispatchToStoredTokens(
      rows.map((r) => r.expoPushToken),
      { title, body, channelId: "kwality-owner-orders", data }
    );
  } catch (err) {
    console.error("notifyOwners error:", err);
  }
}

export async function notifyDriver(
  driverId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  try {
    const rows = await prisma.$queryRaw<Array<{ expoPushToken: string }>>`
      SELECT "expoPushToken"
      FROM "DevicePushToken"
      WHERE "role" = 'DRIVER' AND "targetId" = ${driverId}
    `;
    await dispatchToStoredTokens(
      rows.map((r) => r.expoPushToken),
      { title, body, channelId: "kwality-driver-orders", data }
    );
  } catch (err) {
    console.error("notifyDriver error:", err);
  }
}

export async function notifyAllDrivers(
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  try {
    const rows = await prisma.$queryRaw<Array<{ expoPushToken: string }>>`
      SELECT "expoPushToken"
      FROM "DevicePushToken"
      WHERE "role" = 'DRIVER'
    `;
    await dispatchToStoredTokens(
      rows.map((r) => r.expoPushToken),
      { title, body, channelId: "kwality-driver-orders", data }
    );
  } catch (err) {
    console.error("notifyAllDrivers error:", err);
  }
}

export async function notifyCustomerOrder(
  orderNumber: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  try {
    const cleanNum = orderNumber.trim().toUpperCase();
    const rows = await prisma.$queryRaw<Array<{ expoPushToken: string }>>`
      SELECT "expoPushToken"
      FROM "DevicePushToken"
      WHERE "role" = 'CUSTOMER' AND UPPER("targetId") = ${cleanNum}
    `;
    await dispatchToStoredTokens(
      rows.map((r) => r.expoPushToken),
      { title, body, channelId: "kwality-customer-orders", data }
    );
  } catch (err) {
    console.error("notifyCustomerOrder error:", err);
  }
}
