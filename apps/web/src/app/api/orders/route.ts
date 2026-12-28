import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";
import { sanitizePublicOrder, type PublicTrackingExtra } from "@/lib/publicOrder";
import {
  createOrderTrackingToken,
  phonesMatchForTracking,
  verifyOrderTrackingToken,
} from "@/lib/orderTrackingAuth";
import {
  createValidatedOrder,
  type CheckoutPayload,
} from "@/lib/orderBuilder";

export const dynamic = "force-dynamic";

const PUBLIC_GET_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: PUBLIC_GET_CORS_HEADERS });
}

const LIVE_TRACK_STATUSES = new Set([
  "DRIVER_ASSIGNED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
]);

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get("orderNumber");
  const token = req.nextUrl.searchParams.get("token");
  const phone = req.nextUrl.searchParams.get("phone");
  const adminSession = await requireAdminRequest(req);

  if (orderNumber) {
    const cleanNum = orderNumber.trim();
    if (!cleanNum) {
      return NextResponse.json({ error: "Order number is required." }, { status: 400 });
    }

    if (!adminSession && !token && !phone) {
      return NextResponse.json(
        {
          error:
            "For your privacy, please enter the phone number used at checkout or open your signed order confirmation link.",
        },
        {
          status: 401,
          headers: { ...PUBLIC_GET_CORS_HEADERS, "Cache-Control": "no-store" },
        }
      );
    }

    const found = await prisma.order.findFirst({
      where: {
        orderNumber: { equals: cleanNum, mode: "insensitive" },
      },
      include: { items: true },
    });
    if (!found) {
      return NextResponse.json(
        { error: "No matching order was found. Please check your details." },
        {
          status: 404,
          headers: { ...PUBLIC_GET_CORS_HEADERS, "Cache-Control": "no-store" },
        }
      );
    }

    if (adminSession) {
      return NextResponse.json(
        { order: found },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const authorizedByToken = verifyOrderTrackingToken(
      token,
      found.id,
      found.orderNumber
    );
    const authorizedByPhone = phonesMatchForTracking(found.customerPhone, phone);

    if (!authorizedByToken && !authorizedByPhone) {
      // Return generic message to prevent order-number enumeration
      return NextResponse.json(
        { error: "No matching order was found. Please check your order number and phone number." },
        {
          status: 404,
          headers: { ...PUBLIC_GET_CORS_HEADERS, "Cache-Control": "no-store" },
        }
      );
    }

    const extra: PublicTrackingExtra = {
      trackingToken: createOrderTrackingToken(found.id, found.orderNumber),
    };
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
    if (
      found.orderType === "DELIVERY" &&
      found.driverId &&
      LIVE_TRACK_STATUSES.has(found.status)
    ) {
      const drv = await prisma.driver.findUnique({
        where: { id: found.driverId },
        select: { name: true },
      });
      if (drv) {
        extra.driverFirstName = drv.name.split(" ")[0];
        extra.driverStatusMessage =
          found.status === "DRIVER_ASSIGNED"
            ? "Assigned and preparing for pickup at our kitchen."
            : found.status === "PICKED_UP"
            ? "Picked up from our kitchen and heading your way."
            : "Out for delivery to your address.";
      }
    }

    // Never expose customer PII, Stripe IDs, or exact driver GPS coordinates publicly
    return NextResponse.json(
      { order: sanitizePublicOrder(found, extra) },
      { headers: { ...PUBLIC_GET_CORS_HEADERS, "Cache-Control": "no-store" } }
    );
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
