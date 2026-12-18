import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  buildDriverScopedState,
  extractDriverBearer,
  requireDriverRequest,
  verifySameOrigin,
} from "@/lib/driverServerAuth";
import { notifyCustomerOrder, notifyOwners } from "@/lib/pushNotifications";
import { uploadBase64ImageToSupabase } from "@/lib/supabaseStorage";
import {
  broadcastKwalityEvents,
  broadcastOrderUpdate,
  KWALITY_TOPICS,
} from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

const ALLOWED_NEXT_STATUSES = new Set([
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
]);

const VALID_TRANSITIONS: Record<string, string[]> = {
  PAID: ["PICKED_UP", "OUT_FOR_DELIVERY"],
  ACCEPTED: ["PICKED_UP", "OUT_FOR_DELIVERY"],
  PREPARING: ["PICKED_UP", "OUT_FOR_DELIVERY"],
  READY: ["PICKED_UP", "OUT_FOR_DELIVERY"],
  DRIVER_ASSIGNED: ["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"],
  PICKED_UP: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
};

export async function POST(req: NextRequest) {
  if (!extractDriverBearer(req) && !verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden: Cross-origin request denied." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const auth = await requireDriverRequest(req);
  if (!auth) {
    return NextResponse.json(
      { error: "Unauthorized: Driver authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const driver = auth.driver;
  let body: {
    action?: unknown;
    status?: unknown;
    orderId?: unknown;
    deliveryPhotoBase64?: unknown;
    deliveryPhotoMimeType?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  switch (body.action) {
    case "TOGGLE_AVAILABILITY": {
      const nextStatus =
        body.status === "AVAILABLE" || body.status === "OFFLINE"
          ? body.status
          : driver.status === "AVAILABLE"
          ? "OFFLINE"
          : "AVAILABLE";

      if (driver.status === "BUSY" && nextStatus === "OFFLINE" && driver.activeOrderId) {
        return NextResponse.json(
          { error: "Complete your active delivery before going offline." },
          { status: 409 }
        );
      }

      await prisma.driver.update({
        where: { id: driver.id },
        data: { status: nextStatus },
      });
      await broadcastKwalityEvents([
        {
          topic: KWALITY_TOPICS.owner,
          payload: { type: "DRIVER_STATUS", driverId: driver.id, status: nextStatus },
        },
      ]);
      break;
    }

    case "CLAIM_ORDER": {
      if (typeof body.orderId !== "string") {
        return NextResponse.json({ error: "Invalid orderId." }, { status: 400 });
      }
      if (driver.status === "OFFLINE") {
        return NextResponse.json(
          { error: "Switch status to Online before claiming a delivery." },
          { status: 409 }
        );
      }

      const order = await prisma.order.findUnique({
        where: { id: body.orderId },
      });
      if (!order || order.orderType !== "DELIVERY") {
        return NextResponse.json(
          { error: "Delivery order not found." },
          { status: 404 }
        );
      }
      if (order.driverId && order.driverId !== driver.id) {
        return NextResponse.json(
          { error: "Order was already claimed by another driver." },
          { status: 409 }
        );
      }
      if (!["PAID", "ACCEPTED", "PREPARING", "READY"].includes(order.status)) {
        return NextResponse.json(
          { error: `Order in ${order.status} status cannot be claimed.` },
          { status: 409 }
        );
      }

      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: {
            driverId: driver.id,
            driverName: driver.name,
            status: "DRIVER_ASSIGNED",
          },
        }),
        prisma.driver.update({
          where: { id: driver.id },
          data: {
            status: "BUSY",
            activeOrderId: order.id,
          },
        }),
      ]);
      void notifyOwners(
        `Driver Claimed #${order.orderNumber}`,
        `${driver.name} accepted delivery for ${order.customerName}.`,
        { type: "DRIVER_CLAIMED", orderNumber: order.orderNumber }
      );
      void notifyCustomerOrder(
        order.orderNumber,
        `Driver Assigned • #${order.orderNumber}`,
        `${driver.name.split(" ")[0]} is heading to Kwality to pick up your order.`,
        { type: "ORDER_STATUS", orderNumber: order.orderNumber, status: "DRIVER_ASSIGNED" }
      );
      await broadcastOrderUpdate({
        type: "DRIVER_ASSIGNED",
        orderNumber: order.orderNumber,
        orderId: order.id,
        status: "DRIVER_ASSIGNED",
        branchId: order.branchId,
        driverId: driver.id,
        driverFirstName: driver.name.split(" ")[0],
        includeDriversQueue: true,
      });
      break;
    }

    case "ADVANCE_DELIVERY": {
      if (
        typeof body.orderId !== "string" ||
        typeof body.status !== "string" ||
        !ALLOWED_NEXT_STATUSES.has(body.status)
      ) {
        return NextResponse.json(
          { error: "Invalid orderId or delivery status." },
          { status: 400 }
        );
      }

      const order = await prisma.order.findUnique({
        where: { id: body.orderId },
      });
      if (!order || order.driverId !== driver.id) {
        return NextResponse.json(
          { error: "This order is not assigned to your driver account." },
          { status: 403 }
        );
      }

      const allowedNext = VALID_TRANSITIONS[order.status] ?? [];
      if (!allowedNext.includes(body.status)) {
        return NextResponse.json(
          {
            error: `Cannot transition order from ${order.status} to ${body.status}.`,
          },
          { status: 409 }
        );
      }

      if (body.status === "DELIVERED") {
        let deliveryPhotoUrl: string | undefined;
        if (
          typeof body.deliveryPhotoBase64 === "string" &&
          body.deliveryPhotoBase64.trim()
        ) {
          const uploaded = await uploadBase64ImageToSupabase(
            "deliveries",
            order.orderNumber,
            body.deliveryPhotoBase64,
            typeof body.deliveryPhotoMimeType === "string"
              ? body.deliveryPhotoMimeType
              : "image/jpeg"
          );
          if (uploaded) deliveryPhotoUrl = uploaded;
        }
        await prisma.$transaction([
          prisma.order.update({
            where: { id: order.id },
            data: {
              status: "DELIVERED",
              deliveredAt: new Date(),
              ...(deliveryPhotoUrl ? { deliveryPhotoUrl } : {}),
            },
          }),
          prisma.driver.update({
            where: { id: driver.id },
            data: {
              status: "AVAILABLE",
              activeOrderId: null,
              completedDeliveries: { increment: 1 },
            },
          }),
        ]);
        void notifyOwners(
          `Delivered #${order.orderNumber}`,
          `${driver.name} delivered #${order.orderNumber} ($${order.total.toFixed(2)}).`,
          { type: "ORDER_DELIVERED", orderNumber: order.orderNumber }
        );
        void notifyCustomerOrder(
          order.orderNumber,
          `Order #${order.orderNumber} Delivered!`,
          "Enjoy your meal from Kwality Indian Cuisine & Ice Cream!",
          { type: "ORDER_STATUS", orderNumber: order.orderNumber, status: "DELIVERED" }
        );
        await broadcastOrderUpdate({
          type: "ORDER_UPDATED",
          orderNumber: order.orderNumber,
          orderId: order.id,
          status: "DELIVERED",
          branchId: order.branchId,
          driverId: driver.id,
          driverFirstName: driver.name.split(" ")[0],
          includeDriversQueue: true,
        });
      } else {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            status: body.status,
            ...(body.status === "PICKED_UP" ? { pickedUpAt: new Date() } : {}),
          },
        });
        void notifyCustomerOrder(
          order.orderNumber,
          body.status === "OUT_FOR_DELIVERY"
            ? `Out for Delivery • #${order.orderNumber}`
            : `Order Picked Up • #${order.orderNumber}`,
          `${driver.name.split(" ")[0]} is on the way with your Kwality order.`,
          { type: "ORDER_STATUS", orderNumber: order.orderNumber, status: body.status }
        );
        await broadcastOrderUpdate({
          type: "ORDER_UPDATED",
          orderNumber: order.orderNumber,
          orderId: order.id,
          status: body.status,
          branchId: order.branchId,
          driverId: driver.id,
          driverFirstName: driver.name.split(" ")[0],
        });
      }
      break;
    }

    default:
      return NextResponse.json({ error: "Unknown driver action." }, { status: 400 });
  }

  const state = await buildDriverScopedState(driver.id);
  return NextResponse.json(state, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
