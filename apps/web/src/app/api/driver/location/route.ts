import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  extractDriverBearer,
  requireDriverRequest,
  verifySameOrigin,
} from "@/lib/driverServerAuth";
import {
  broadcastKwalityEvents,
  KWALITY_TOPICS,
  kwalityOrderTopic,
} from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!extractDriverBearer(req) && !verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden: Cross-origin request denied." },
      { status: 403 }
    );
  }

  const auth = await requireDriverRequest(req);
  if (!auth) {
    return NextResponse.json(
      { error: "Unauthorized: Driver authentication required." },
      { status: 401 }
    );
  }

  let lat: number;
  let lng: number;
  try {
    const body = (await req.json()) as { lat?: unknown; lng?: unknown };
    lat = Number(body.lat);
    lng = Number(body.lng);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      { error: "Valid lat and lng coordinates are required." },
      { status: 400 }
    );
  }

  await prisma.$executeRaw`
    UPDATE "Driver"
    SET "currentLat" = ${lat}, "currentLng" = ${lng}, "lastLocationAt" = NOW()
    WHERE "id" = ${auth.driver.id}
  `;

  const events: Parameters<typeof broadcastKwalityEvents>[0] = [
    {
      topic: KWALITY_TOPICS.owner,
      payload: {
        type: "DRIVER_LOCATION",
        driverId: auth.driver.id,
        lat,
        lng,
      },
    },
  ];

  if (auth.driver.activeOrderId) {
    const activeOrder = await prisma.order.findUnique({
      where: { id: auth.driver.activeOrderId },
      select: { orderNumber: true, status: true },
    });
    if (
      activeOrder &&
      ["DRIVER_ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(
        activeOrder.status
      )
    ) {
      events.push({
        topic: kwalityOrderTopic(activeOrder.orderNumber),
        payload: {
          type: "DRIVER_LOCATION",
          orderNumber: activeOrder.orderNumber,
          driverFirstName: auth.driver.name.split(" ")[0],
          lat,
          lng,
        },
      });
    }
  }

  await broadcastKwalityEvents(events);

  return NextResponse.json({ ok: true, lat, lng });
}
