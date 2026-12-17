import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest } from "@/lib/adminServerAuth";
import { requireDriverRequest } from "@/lib/driverServerAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: {
    role?: unknown;
    targetId?: unknown;
    expoPushToken?: unknown;
    platform?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const role = typeof body.role === "string" ? body.role.trim().toUpperCase() : "";
  const expoPushToken =
    typeof body.expoPushToken === "string" ? body.expoPushToken.trim() : "";
  const platform =
    typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "unknown";
  let targetId =
    typeof body.targetId === "string" ? body.targetId.trim() : "";

  if (
    !["OWNER", "DRIVER", "CUSTOMER"].includes(role) ||
    !expoPushToken.startsWith("ExponentPushToken[")
  ) {
    return NextResponse.json(
      { error: "Valid role and Expo push token are required." },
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
    VALUES (${rowId}, ${role}, ${targetId}, ${expoPushToken}, ${platform}, NOW())
    ON CONFLICT ("expoPushToken") DO UPDATE SET
      "role" = EXCLUDED."role",
      "targetId" = EXCLUDED."targetId",
      "platform" = EXCLUDED."platform",
      "updatedAt" = NOW()
  `;

  return NextResponse.json({ ok: true, role, targetId });
}
