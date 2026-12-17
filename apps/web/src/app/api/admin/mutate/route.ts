import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma, getFullDatabaseState } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";
import { notifyCustomerOrder, notifyDriver } from "@/lib/pushNotifications";
import { getStripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

const ALLOWED_ORDER_STATUSES = new Set([
  "PAID",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "DRIVER_ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
]);

const ALLOWED_CATERING_STATUSES = new Set([
  "NEW",
  "CONTACTED",
  "QUOTED",
  "CONFIRMED",
  "ARCHIVED",
]);

const ALLOWED_BRANCHES = new Set(["california-ave", "panama-ln"]);

function hashDriverPin(pin: string): string {
  const saltHex = crypto.randomBytes(16).toString("hex");
  const derivedHex = crypto.scryptSync(pin, saltHex, 64).toString("hex");
  return `scrypt:${saltHex}:${derivedHex}`;
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden: Cross-origin request denied." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await requireAdminRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized: Admin authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const body = (await req.json()) as Record<string, unknown>;

  switch (body.action) {
    case "UPDATE_ORDER_STATUS": {
      if (
        typeof body.orderId !== "string" ||
        !ALLOWED_ORDER_STATUSES.has(String(body.status))
      ) {
        return NextResponse.json(
          { error: "Invalid orderId or status." },
          { status: 400 }
        );
      }

      const nextStatus = String(body.status);
      const existingOrder = await prisma.order.findUnique({
        where: { id: body.orderId },
      });
      if (!existingOrder) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      // Issue an actual Stripe refund when moving a Stripe-paid order to REFUNDED
      if (
        nextStatus === "REFUNDED" &&
        existingOrder.paymentStatus !== "REFUNDED" &&
        existingOrder.paymentIntentId?.startsWith("pi_") &&
        !existingOrder.paymentIntentId.startsWith("pi_3Qx") &&
        !existingOrder.paymentIntentId.startsWith("pi_stripe_") &&
        process.env.STRIPE_SECRET_KEY
      ) {
        try {
          const stripe = getStripeClient();
          await stripe.refunds.create({
            payment_intent: existingOrder.paymentIntentId,
            reason: "requested_by_customer",
          });
        } catch (err) {
          const stripeMsg =
            err instanceof Error ? err.message : "Stripe refund failed.";
          if (!stripeMsg.toLowerCase().includes("already been refunded")) {
            return NextResponse.json(
              { error: `Stripe refund failed: ${stripeMsg}` },
              { status: 502 }
            );
          }
        }
      }

      const updatedOrder = await prisma.order.update({
        where: { id: existingOrder.id },
        data: {
          status: nextStatus,
          ...(nextStatus === "REFUNDED" ? { paymentStatus: "REFUNDED" } : {}),
          ...(nextStatus === "DELIVERED" || nextStatus === "COMPLETED"
            ? { deliveredAt: new Date() }
            : {}),
        },
      });

      if (
        ["ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "REFUNDED"].includes(
          nextStatus
        )
      ) {
        void notifyCustomerOrder(
          updatedOrder.orderNumber,
          `Order #${updatedOrder.orderNumber} Update`,
          `Status is now ${nextStatus.replace(/_/g, " ")}.`,
          {
            type: "ORDER_STATUS",
            orderNumber: updatedOrder.orderNumber,
            status: nextStatus,
          }
        );
      }
      break;
    }

    case "ASSIGN_DRIVER": {
      if (
        typeof body.orderId !== "string" ||
        typeof body.driverId !== "string"
      ) {
        return NextResponse.json(
          { error: "Invalid orderId or driverId." },
          { status: 400 }
        );
      }
      const [order, driver] = await Promise.all([
        prisma.order.findUnique({ where: { id: body.orderId } }),
        prisma.driver.findUnique({ where: { id: body.driverId } }),
      ]);
      if (!order || !driver) {
        return NextResponse.json(
          { error: "Order or driver not found." },
          { status: 404 }
        );
      }

      const nextStatus = ["PAID", "READY", "PREPARING", "ACCEPTED"].includes(
        order.status
      )
        ? "DRIVER_ASSIGNED"
        : order.status;

      const txOps = [
        prisma.order.update({
          where: { id: order.id },
          data: {
            driverId: driver.id,
            driverName: driver.name,
            status: nextStatus,
          },
        }),
        prisma.driver.update({
          where: { id: driver.id },
          data: { status: "BUSY", activeOrderId: order.id },
        }),
      ];

      // Release previously assigned driver if this order was reassigned
      if (order.driverId && order.driverId !== driver.id) {
        txOps.push(
          prisma.driver.update({
            where: { id: order.driverId },
            data: { status: "AVAILABLE", activeOrderId: null },
          })
        );
      }

      await prisma.$transaction(txOps);

      void notifyDriver(
        driver.id,
        `New Assigned Run #${order.orderNumber}`,
        `Pickup at ${
          order.branchId === "california-ave" ? "Cal Ave" : "Panama Ln"
        } → ${order.deliveryAddress || "Bakersfield"}`,
        { type: "ASSIGN_DRIVER", orderId: order.id, orderNumber: order.orderNumber }
      );
      break;
    }

    case "TOGGLE_BRANCH_PAUSE": {
      if (!ALLOWED_BRANCHES.has(String(body.branchId))) {
        return NextResponse.json({ error: "Invalid branchId." }, { status: 400 });
      }
      const branch = await prisma.branch.findUnique({
        where: { id: String(body.branchId) },
      });
      if (branch) {
        await prisma.branch.update({
          where: { id: branch.id },
          data: { isOrderingPaused: !branch.isOrderingPaused },
        });
      }
      break;
    }

    case "TOGGLE_MENU_BRANCH": {
      if (
        typeof body.itemId !== "string" ||
        !ALLOWED_BRANCHES.has(String(body.branchId))
      ) {
        return NextResponse.json(
          { error: "Invalid itemId or branchId." },
          { status: 400 }
        );
      }
      const branchId = String(body.branchId);
      const item = await prisma.menuItem.findUnique({
        where: { id: body.itemId },
      });
      if (item) {
        const hasBranch = item.availableBranches.includes(branchId);
        const nextBranches = hasBranch
          ? item.availableBranches.filter((b) => b !== branchId)
          : [...item.availableBranches, branchId];
        await prisma.menuItem.update({
          where: { id: item.id },
          data: { availableBranches: nextBranches },
        });
      }
      break;
    }

    case "UPDATE_MENU_ITEM": {
      if (typeof body.itemId !== "string") {
        return NextResponse.json({ error: "Invalid itemId." }, { status: 400 });
      }
      const data: { price?: number; description?: string; popular?: boolean } =
        {};
      if (body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price <= 0 || price > 500) {
          return NextResponse.json({ error: "Invalid price." }, { status: 400 });
        }
        data.price = Number(price.toFixed(2));
      }
      if (typeof body.description === "string") {
        data.description = body.description.trim();
      }
      if (typeof body.popular === "boolean") {
        data.popular = body.popular;
      }
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: "No fields to update." }, { status: 400 });
      }
      await prisma.menuItem.update({
        where: { id: body.itemId },
        data,
      });
      break;
    }

    case "UPDATE_CATERING_STATUS": {
      if (
        typeof body.enquiryId !== "string" ||
        !ALLOWED_CATERING_STATUSES.has(String(body.status))
      ) {
        return NextResponse.json(
          { error: "Invalid enquiryId or status." },
          { status: 400 }
        );
      }
      await prisma.cateringEnquiry.update({
        where: { id: body.enquiryId },
        data: { status: String(body.status) },
      });
      break;
    }

    case "TOGGLE_COUPON": {
      if (typeof body.couponId !== "string") {
        return NextResponse.json({ error: "Invalid couponId." }, { status: 400 });
      }
      const cpn = await prisma.coupon.findUnique({
        where: { id: body.couponId },
      });
      if (cpn) {
        await prisma.coupon.update({
          where: { id: cpn.id },
          data: { active: !cpn.active },
        });
      }
      break;
    }

    case "TOGGLE_DRIVER_VERIFY": {
      if (typeof body.driverId !== "string") {
        return NextResponse.json({ error: "Invalid driverId." }, { status: 400 });
      }
      const drv = await prisma.driver.findUnique({
        where: { id: body.driverId },
      });
      if (drv) {
        await prisma.driver.update({
          where: { id: drv.id },
          data: { verified: !drv.verified },
        });
      }
      break;
    }

    case "CREATE_DRIVER": {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const phone = typeof body.phone === "string" ? body.phone.trim() : "";
      const vehicle = typeof body.vehicle === "string" ? body.vehicle.trim() : "";
      const licensePlate =
        typeof body.licensePlate === "string" ? body.licensePlate.trim().toUpperCase() : "";
      const branchId = String(body.branchId || "california-ave");
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";

      if (
        !name ||
        !phone ||
        !vehicle ||
        !licensePlate ||
        !ALLOWED_BRANCHES.has(branchId) ||
        !/^\d{4,8}$/.test(pin)
      ) {
        return NextResponse.json(
          {
            error:
              "Name, phone, vehicle, license plate, branchId, and 4–8 digit PIN are required.",
          },
          { status: 400 }
        );
      }

      const driverId = `drv-${Date.now().toString().slice(-6)}`;
      const pinHash = hashDriverPin(pin);

      await prisma.driver.create({
        data: {
          id: driverId,
          name,
          phone,
          vehicle,
          licensePlate,
          status: "AVAILABLE",
          verified: true,
          completedDeliveries: 0,
          rating: 5.0,
          branchId,
        },
      });
      await prisma.$executeRaw`
        INSERT INTO "DriverAccess" ("driverId", "pinHash", "active", "updatedAt")
        VALUES (${driverId}, ${pinHash}, true, NOW())
        ON CONFLICT ("driverId") DO UPDATE SET
          "pinHash" = EXCLUDED."pinHash",
          "active" = true,
          "updatedAt" = NOW()
      `;
      break;
    }

    case "SET_DRIVER_PIN": {
      const driverId = typeof body.driverId === "string" ? body.driverId.trim() : "";
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";
      if (!driverId || !/^\d{4,8}$/.test(pin)) {
        return NextResponse.json(
          { error: "Valid driverId and 4–8 digit PIN are required." },
          { status: 400 }
        );
      }
      const drv = await prisma.driver.findUnique({ where: { id: driverId } });
      if (!drv) {
        return NextResponse.json({ error: "Driver not found." }, { status: 404 });
      }
      const pinHash = hashDriverPin(pin);
      await prisma.$executeRaw`
        INSERT INTO "DriverAccess" ("driverId", "pinHash", "active", "updatedAt")
        VALUES (${driverId}, ${pinHash}, true, NOW())
        ON CONFLICT ("driverId") DO UPDATE SET
          "pinHash" = EXCLUDED."pinHash",
          "active" = true,
          "updatedAt" = NOW()
      `;
      break;
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const db = await getFullDatabaseState();
  return NextResponse.json(db, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
