import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest } from "@/lib/adminServerAuth";
import { requireDriverRequest } from "@/lib/driverServerAuth";
import { isFirebaseConfigured } from "@/lib/firebaseMessaging";

export const dynamic = "force-dynamic";

const FCM_TOKEN_PREFIX = "fcm:";

function normalizePushToken(raw: {
  fcmToken?: unknown;
  expoPushToken?: unknown;
}): { storedToken: string; provider: "FCM" | "EXPO" } | null {
  const fcm =
    typeof raw.fcmToken === "string" ? raw.fcmToken.trim() : "";
  if (fcm.length >= 20 && fcm.length <= 4096) {
    return {
      storedToken: fcm.startsWith(FCM_TOKEN_PREFIX)
        ? fcm
        : `${FCM_TOKEN_PREFIX}${fcm}`,
      provider: "FCM",
    };
  }

  const expo =
    typeof raw.expoPushToken === "string" ? raw.expoPushToken.trim() : "";
  if (expo.startsWith(FCM_TOKEN_PREFIX) && expo.length >= 24) {
    return { storedToken: expo, provider: "FCM" };
  }
  if (expo.startsWith("ExponentPushToken[")) {
    return { storedToken: expo, provider: "EXPO" };
  }
  return null;
}

export async function POST(req: NextRequest) {
  let body: {
    role?: unknown;
    targetId?: unknown;
    fcmToken?: unknown;
    expoPushToken?: unknown;
    platform?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const role = typeof body.role === "string" ? body.role.trim().toUpperCase() : "";
  const tokenInfo = normalizePushToken({
    fcmToken: body.fcmToken,
    expoPushToken: body.expoPushToken,
  });
  const platform =
    typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "unknown";
  let targetId =
    typeof body.targetId === "string" ? body.targetId.trim() : "";

  if (!["OWNER", "DRIVER", "CUSTOMER"].includes(role) || !tokenInfo) {
    return NextResponse.json(
      { error: "Valid role and FCM or Expo push token are required." },
      { status: 400 }
    );
  }

  if (role === "OWNER") {
    const admin = await requireAdminRequest(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    targetId = admin.sub || "owner";
  } else if (role === "DRIVER") {
    const driverAuth = await requireDriverRequest(req);
    if (!driverAuth) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    targetId = driverAuth.driver.id;
  } else if (role === "CUSTOMER") {
    if (!targetId) {
      return NextResponse.json(
        { error: "orderNumber targetId is required for customer push updates." },
        { status: 400 }
      );
    }
    const order = await prisma.order.findFirst({
      where: { orderNumber: { equals: targetId, mode: "insensitive" } },
      select: { orderNumber: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    targetId = order.orderNumber;
  }

  const rowId = `push-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await prisma.$executeRaw`
    INSERT INTO "DevicePushToken" ("id", "role", "targetId", "expoPushToken", "platform", "updatedAt")
    VALUES (${rowId}, ${role}, ${targetId}, ${tokenInfo.storedToken}, ${platform}, NOW())
    ON CONFLICT ("expoPushToken") DO UPDATE SET
      "role" = EXCLUDED."role",
      "targetId" = EXCLUDED."targetId",
      "platform" = EXCLUDED."platform",
      "updatedAt" = NOW()
  `;

  return NextResponse.json({
    ok: true,
    role,
    targetId,
    provider: tokenInfo.provider,
    firebaseConfigured: isFirebaseConfigured(),
  });
}
