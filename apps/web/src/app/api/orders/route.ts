import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";
import { sanitizePublicOrder, type PublicTrackingExtra } from "@/lib/publicOrder";
import {
  createValidatedOrder,
  type CheckoutPayload,
} from "@/lib/orderBuilder";

export const dynamic = "force-dynamic";

const LIVE_TRACK_STATUSES = new Set([
  "DRIVER_ASSIGNED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
]);

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get("orderNumber");
  const adminSession = await requireAdminRequest(req);

  if (orderNumber) {
    const found = await prisma.order.findFirst({
      where: {
        orderNumber: { equals: orderNumber.trim(), mode: "insensitive" },
      },
      include: { items: true },
    });
    if (!found) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (adminSession) {
      return NextResponse.json({ order: found });
    }

    const extra: PublicTrackingExtra = {};
    const branch = await prisma.branch.findUnique({ where: { id: found.branchId } });
    if (branch) {
      extra.pickupLocation = {
        name: branch.shortName,
        address: branch.address,
        cityStateZip: branch.cityStateZip,
        lat: branch.lat,
        lng: branch.lng,
        phone: branch.phone,
      };
    }
    if (found.driverId && LIVE_TRACK_STATUSES.has(found.status)) {
      const drv = await prisma.driver.findUnique({
        where: { id: found.driverId },
        select: { name: true, currentLat: true, currentLng: true, lastLocationAt: true },
      });
      if (drv) {
        extra.driverFirstName = drv.name.split(" ")[0];
        if (typeof drv.currentLat === "number" && typeof drv.currentLng === "number") {
          extra.driverLocation = {
            lat: drv.currentLat,
            lng: drv.currentLng,
            lastLocationAt: drv.lastLocationAt?.toISOString(),
          };
        }
      }
    }

    // Public tracking returns status, schedule, items, totals, and active delivery tracking only (never customer PII or Stripe IDs)
    return NextResponse.json({ order: sanitizePublicOrder(found, extra) });
  }

  // Listing all orders across customers requires admin authentication
  if (!adminSession) {
    return NextResponse.json(
      { error: "Unauthorized: Admin authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const orders = await prisma.order.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden: Cross-origin request denied." },
      { status: 403 }
    );
  }

  const adminSession = await requireAdminRequest(req);
  if (!adminSession) {
    return NextResponse.json(
      { error: "Unauthorized: Direct order creation requires admin access. Customers must checkout via /api/checkout." },
      { status: 401 }
    );
  }

  const body = (await req.json()) as CheckoutPayload;
  const result = await createValidatedOrder(body, "PAID");

  if ("error" in result) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ order: result.order }, { status: 201 });
}
