import { prisma } from "@kwality/shared/prisma";

interface ExpoPushMessage {
  to: string;
  sound?: "default";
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
    const messages: ExpoPushMessage[] = rows
      .filter((r) => r.expoPushToken?.startsWith("ExponentPushToken["))
      .map((r) => ({
        to: r.expoPushToken,
        sound: "default",
        title,
        body,
        data,
      }));
    await sendExpoPushMessages(messages);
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
    const messages: ExpoPushMessage[] = rows
      .filter((r) => r.expoPushToken?.startsWith("ExponentPushToken["))
      .map((r) => ({
        to: r.expoPushToken,
        sound: "default",
        title,
        body,
        data,
      }));
    await sendExpoPushMessages(messages);
  } catch (err) {
    console.error("notifyDriver error:", err);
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
    const messages: ExpoPushMessage[] = rows
      .filter((r) => r.expoPushToken?.startsWith("ExponentPushToken["))
      .map((r) => ({
        to: r.expoPushToken,
        sound: "default",
        title,
        body,
        data,
      }));
    await sendExpoPushMessages(messages);
  } catch (err) {
    console.error("notifyCustomerOrder error:", err);
  }
}
