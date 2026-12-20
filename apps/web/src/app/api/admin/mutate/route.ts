import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma, getFullDatabaseState } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";
import { notifyCustomerOrder, notifyDriver } from "@/lib/pushNotifications";
import { getStripeClient } from "@/lib/stripe";
import { uploadBase64ImageToSupabase } from "@/lib/supabaseStorage";
import {
  broadcastKwalityEvents,
  broadcastOrderUpdate,
  KWALITY_TOPICS,
  kwalityDriverTopic,
} from "@/lib/realtimeBroadcast";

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

const ALLOWED_REFUND_REASONS = new Set([
  "requested_by_customer",
  "duplicate",
  "fraudulent",
]);

async function logAdminAudit(entry: {
  action: string;
  targetType: string;
  targetId: string;
  actor: string;
  details: string;
}) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        id: `aud-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        actor: entry.actor,
        details: entry.details,
      },
    });
  } catch (err) {
    console.error("Failed to write AdminAuditLog:", err);
  }
}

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
      let autoRefundStripeId: string | null = null;
      let autoRefundCents = 0;
      if (
        nextStatus === "REFUNDED" &&
        existingOrder.paymentStatus !== "REFUNDED"
      ) {
        const alreadyRefundedCents = Math.round(
          (existingOrder.refundedAmount ?? 0) * 100
        );
        const remainingCents = Math.max(
          0,
          Math.round(existingOrder.total * 100) - alreadyRefundedCents
        );
        if (
          remainingCents > 0 &&
          existingOrder.paymentIntentId?.startsWith("pi_") &&
          !existingOrder.paymentIntentId.startsWith("pi_3Qx") &&
          !existingOrder.paymentIntentId.startsWith("pi_stripe_") &&
          process.env.STRIPE_SECRET_KEY
        ) {
          try {
            const stripe = getStripeClient();
            const refund = await stripe.refunds.create(
              {
                payment_intent: existingOrder.paymentIntentId,
                amount: remainingCents,
                reason: "requested_by_customer",
                metadata: {
                  orderId: existingOrder.id,
                  orderNumber: existingOrder.orderNumber,
                  issuedBy: session.sub,
                },
              },
              {
                idempotencyKey: `kwality-refund-${existingOrder.id}-${alreadyRefundedCents}-${remainingCents}`,
              }
            );
            autoRefundStripeId = refund.id;
            autoRefundCents = remainingCents;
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
      }

      const updatedOrder = await prisma.order.update({
        where: { id: existingOrder.id },
        data: {
          status: nextStatus,
          ...(nextStatus === "REFUNDED"
            ? {
                paymentStatus: "REFUNDED",
                refundedAmount: existingOrder.total,
              }
            : {}),
          ...(nextStatus === "DELIVERED" || nextStatus === "COMPLETED"
            ? { deliveredAt: new Date() }
            : {}),
        },
      });

      if (autoRefundCents > 0) {
        await prisma.refund.create({
          data: {
            id: `ref-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            orderId: existingOrder.id,
            stripeRefundId: autoRefundStripeId,
            amount: Number((autoRefundCents / 100).toFixed(2)),
            reason: "requested_by_customer",
            note: "Status changed to REFUNDED in admin panel.",
            issuedBy: session.sub,
          },
        });
      }

      await logAdminAudit({
        action: "UPDATE_ORDER_STATUS",
        targetType: "ORDER",
        targetId: existingOrder.orderNumber,
        actor: session.sub,
        details: `${existingOrder.status} -> ${nextStatus}${
          autoRefundCents > 0
            ? ` (Stripe refund $${(autoRefundCents / 100).toFixed(2)})`
            : ""
        }`,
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
      await broadcastOrderUpdate({
        type: "ORDER_UPDATED",
        orderNumber: updatedOrder.orderNumber,
        orderId: updatedOrder.id,
        status: nextStatus,
        branchId: updatedOrder.branchId,
        driverId: updatedOrder.driverId ?? undefined,
        includeDriversQueue: updatedOrder.orderType === "DELIVERY",
      });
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

      const pickupLabel =
        order.branchId === "california-ave"
          ? "California Ave (5625 California Ave)"
          : "Panama Lane (3541 Panama Ln)";
      const dropLabel = order.deliveryAddress || "Bakersfield, CA";
      void notifyDriver(
        driver.id,
        `Assigned Delivery #${order.orderNumber}`,
        `Pickup: ${pickupLabel}\nDrop: ${dropLabel}`,
        {
          type: "ASSIGN_DRIVER",
          orderId: order.id,
          orderNumber: order.orderNumber,
          pickupAddress: pickupLabel,
          dropAddress: dropLabel,
        }
      );
      await broadcastOrderUpdate({
        type: "DRIVER_ASSIGNED",
        orderNumber: order.orderNumber,
        orderId: order.id,
        status: nextStatus,
        branchId: order.branchId,
        driverId: driver.id,
        driverFirstName: driver.name.split(" ")[0],
        includeDriversQueue: true,
      });
      if (order.driverId && order.driverId !== driver.id) {
        await broadcastKwalityEvents([
          {
            topic: kwalityDriverTopic(order.driverId),
            payload: { type: "DRIVER_STATUS", driverId: order.driverId, status: "AVAILABLE" },
          },
        ]);
      }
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
        await broadcastKwalityEvents([
          { topic: KWALITY_TOPICS.catalog, payload: { type: "BRANCH_UPDATED", branchId: branch.id } },
          { topic: KWALITY_TOPICS.owner, payload: { type: "BRANCH_UPDATED", branchId: branch.id } },
        ]);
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
        await broadcastKwalityEvents([
          { topic: KWALITY_TOPICS.catalog, payload: { type: "CATALOG_UPDATED", branchId } },
          { topic: KWALITY_TOPICS.owner, payload: { type: "CATALOG_UPDATED", branchId } },
        ]);
      }
      break;
    }

    case "UPDATE_MENU_ITEM": {
      if (typeof body.itemId !== "string") {
        return NextResponse.json({ error: "Invalid itemId." }, { status: 400 });
      }
      const data: {
        name?: string;
        price?: number;
        description?: string;
        popular?: boolean;
        category?: string;
        image?: string;
      } = {};
      if (typeof body.name === "string" && body.name.trim()) {
        data.name = body.name.trim();
      }
      if (typeof body.category === "string" && body.category.trim()) {
        data.category = body.category.trim();
      }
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
      if (typeof body.imageBase64 === "string" && body.imageBase64.trim()) {
        const uploaded = await uploadBase64ImageToSupabase(
          "menu",
          body.itemId,
          body.imageBase64,
          typeof body.imageMimeType === "string" ? body.imageMimeType : "image/jpeg"
        );
        if (uploaded) data.image = uploaded;
      } else if (typeof body.image === "string" && body.image.trim()) {
        data.image = body.image.trim();
      }
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: "No fields to update." }, { status: 400 });
      }
      await prisma.menuItem.update({
        where: { id: body.itemId },
        data,
      });
      await broadcastKwalityEvents([
        { topic: KWALITY_TOPICS.catalog, payload: { type: "CATALOG_UPDATED" } },
        { topic: KWALITY_TOPICS.owner, payload: { type: "CATALOG_UPDATED" } },
      ]);
      break;
    }

    case "CREATE_MENU_ITEM": {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const description =
        typeof body.description === "string" ? body.description.trim() : "";
      const category =
        typeof body.category === "string" ? body.category.trim() : "North Indian Station";
      const section =
        body.section === "ice-cream" ? "ice-cream" : "indian";
      const price = Number(body.price);
      const isVegetarian = body.isVegetarian !== false;
      const supportsSpiceLevel = Boolean(body.supportsSpiceLevel);

      if (!name || !Number.isFinite(price) || price <= 0 || price > 500) {
        return NextResponse.json(
          { error: "Valid dish name and price ($0.01–$500) are required." },
          { status: 400 }
        );
      }

      const slugBase = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 36);
      const id = `${slugBase || "dish"}-${Date.now().toString().slice(-4)}`;

      let imageUrl =
        typeof body.image === "string" && body.image.trim()
          ? body.image.trim()
          : section === "ice-cream"
          ? "/images/ice-cream-showcase.jpg"
          : "/images/curry-naan.jpg";

      if (typeof body.imageBase64 === "string" && body.imageBase64.trim()) {
        const uploaded = await uploadBase64ImageToSupabase(
          "menu",
          id,
          body.imageBase64,
          typeof body.imageMimeType === "string" ? body.imageMimeType : "image/jpeg"
        );
        if (uploaded) imageUrl = uploaded;
      }

      await prisma.menuItem.create({
        data: {
          id,
          name,
          description: description || "Freshly prepared at Kwality Indian Cuisine.",
          price: Number(price.toFixed(2)),
          category,
          section,
          isVegetarian,
          supportsSpiceLevel,
          popular: Boolean(body.popular),
          special: Boolean(body.special),
          image: imageUrl,
          availableBranches: ["california-ave", "panama-ln"],
        },
      });
      await broadcastKwalityEvents([
        { topic: KWALITY_TOPICS.catalog, payload: { type: "CATALOG_UPDATED" } },
        { topic: KWALITY_TOPICS.owner, payload: { type: "CATALOG_UPDATED" } },
      ]);
      break;
    }

    case "DELETE_MENU_ITEM": {
      if (typeof body.itemId !== "string" || !body.itemId.trim()) {
        return NextResponse.json({ error: "Invalid itemId." }, { status: 400 });
      }
      await prisma.menuItem.delete({
        where: { id: body.itemId.trim() },
      });
      await broadcastKwalityEvents([
        { topic: KWALITY_TOPICS.catalog, payload: { type: "CATALOG_UPDATED" } },
        { topic: KWALITY_TOPICS.owner, payload: { type: "CATALOG_UPDATED" } },
      ]);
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
      await broadcastKwalityEvents([
        { topic: KWALITY_TOPICS.owner, payload: { type: "CATERING_UPDATED" } },
      ]);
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
        await broadcastKwalityEvents([
          { topic: KWALITY_TOPICS.catalog, payload: { type: "COUPON_UPDATED" } },
          { topic: KWALITY_TOPICS.owner, payload: { type: "COUPON_UPDATED" } },
        ]);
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
        await broadcastKwalityEvents([
          { topic: KWALITY_TOPICS.owner, payload: { type: "FLEET_UPDATED", driverId: drv.id } },
          { topic: kwalityDriverTopic(drv.id), payload: { type: "FLEET_UPDATED", driverId: drv.id } },
        ]);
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

    case "ISSUE_REFUND": {
      const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
      const rawReason = String(body.reason || "requested_by_customer");
      const reason = ALLOWED_REFUND_REASONS.has(rawReason)
        ? rawReason
        : "requested_by_customer";
      const note =
        typeof body.note === "string" ? body.note.trim().slice(0, 400) : "";

      if (!orderId) {
        return NextResponse.json({ error: "orderId is required." }, { status: 400 });
      }

      const existingOrder = await prisma.order.findUnique({ where: { id: orderId } });
      if (!existingOrder) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (existingOrder.paymentStatus === "REFUNDED") {
        return NextResponse.json(
          { error: "This order has already been fully refunded." },
          { status: 409 }
        );
      }

      const totalCents = Math.round(existingOrder.total * 100);
      const alreadyRefundedCents = Math.round(
        (existingOrder.refundedAmount ?? 0) * 100
      );
      const remainingCents = Math.max(0, totalCents - alreadyRefundedCents);
      if (remainingCents <= 0) {
        return NextResponse.json(
          { error: "No refundable balance remains on this order." },
          { status: 409 }
        );
      }

      const requestedAmount =
        body.amount !== undefined && body.amount !== ""
          ? Number(body.amount)
          : remainingCents / 100;
      if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
        return NextResponse.json(
          { error: "Refund amount must be a positive dollar amount." },
          { status: 400 }
        );
      }
      const refundCents = Math.round(requestedAmount * 100);
      if (refundCents > remainingCents) {
        return NextResponse.json(
          {
            error: `Refund exceeds remaining refundable balance ($${(
              remainingCents / 100
            ).toFixed(2)}).`,
          },
          { status: 400 }
        );
      }

      let stripeRefundId: string | null = null;
      if (
        existingOrder.paymentIntentId?.startsWith("pi_") &&
        !existingOrder.paymentIntentId.startsWith("pi_3Qx") &&
        !existingOrder.paymentIntentId.startsWith("pi_stripe_")
      ) {
        if (!process.env.STRIPE_SECRET_KEY) {
          return NextResponse.json(
            { error: "STRIPE_SECRET_KEY is not configured." },
            { status: 503 }
          );
        }
        try {
          const stripe = getStripeClient();
          const refund = await stripe.refunds.create(
            {
              payment_intent: existingOrder.paymentIntentId,
              amount: refundCents,
              reason: reason as "requested_by_customer" | "duplicate" | "fraudulent",
              metadata: {
                orderId: existingOrder.id,
                orderNumber: existingOrder.orderNumber,
                issuedBy: session.sub,
                ...(note ? { note: note.slice(0, 200) } : {}),
              },
            },
            {
              idempotencyKey: `kwality-refund-${existingOrder.id}-${alreadyRefundedCents}-${refundCents}`,
            }
          );
          stripeRefundId = refund.id;
        } catch (err) {
          return NextResponse.json(
            {
              error: `Stripe refund failed: ${
                err instanceof Error ? err.message : "Unknown Stripe error"
              }`,
            },
            { status: 502 }
          );
        }
      }

      const newRefundedCents = alreadyRefundedCents + refundCents;
      const isFullRefund = newRefundedCents >= totalCents;

      await prisma.$transaction([
        prisma.refund.create({
          data: {
            id: `ref-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            orderId: existingOrder.id,
            stripeRefundId,
            amount: Number((refundCents / 100).toFixed(2)),
            reason,
            note: note || null,
            issuedBy: session.sub,
          },
        }),
        prisma.order.update({
          where: { id: existingOrder.id },
          data: {
            refundedAmount: Number((newRefundedCents / 100).toFixed(2)),
            ...(isFullRefund
              ? { paymentStatus: "REFUNDED", status: "REFUNDED" }
              : {}),
          },
        }),
      ]);

      await logAdminAudit({
        action: isFullRefund ? "FULL_REFUND" : "PARTIAL_REFUND",
        targetType: "ORDER",
        targetId: existingOrder.orderNumber,
        actor: session.sub,
        details: `$${(refundCents / 100).toFixed(2)} (${reason})${
          stripeRefundId ? ` [${stripeRefundId}]` : ""
        }${note ? ` — ${note}` : ""}`,
      });

      void notifyCustomerOrder(
        existingOrder.orderNumber,
        `Refund Issued — Order #${existingOrder.orderNumber}`,
        `A ${isFullRefund ? "full" : "partial"} refund of $${(
          refundCents / 100
        ).toFixed(2)} has been initiated to your original payment method (3–5 business days).`,
        {
          type: "ORDER_STATUS",
          orderNumber: existingOrder.orderNumber,
          status: isFullRefund ? "REFUNDED" : existingOrder.status,
        }
      );

      await broadcastOrderUpdate({
        type: "ORDER_UPDATED",
        orderNumber: existingOrder.orderNumber,
        orderId: existingOrder.id,
        status: isFullRefund ? "REFUNDED" : existingOrder.status,
        branchId: existingOrder.branchId,
      });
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
