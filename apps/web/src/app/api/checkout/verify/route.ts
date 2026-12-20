import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest } from "@/lib/adminServerAuth";
import {
  createOrderTrackingToken,
  phonesMatchForTracking,
  verifyOrderTrackingToken,
} from "@/lib/orderTrackingAuth";
import { sanitizePublicOrder, type PublicTrackingExtra } from "@/lib/publicOrder";
import { getStripeClient } from "@/lib/stripe";
import {
  notifyAllDrivers,
  notifyCustomerOrder,
  notifyOwners,
} from "@/lib/pushNotifications";
import { broadcastOrderUpdate } from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function jsonWithCors(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "no-store",
      ...(init?.headers || {}),
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const sessionIdParam = req.nextUrl.searchParams.get("session_id");
    const orderNumberParam = req.nextUrl.searchParams.get("orderNumber");
    const tokenParam = req.nextUrl.searchParams.get("token");
    const phoneParam = req.nextUrl.searchParams.get("phone");

    let targetSessionId = sessionIdParam;

    const adminSession = await requireAdminRequest(req);

    if (!targetSessionId && orderNumberParam) {
      if (!adminSession && !tokenParam && !phoneParam) {
        return jsonWithCors(
          {
            error:
              "Please enter the phone number used at checkout or open your signed confirmation link.",
          },
          { status: 401 }
        );
      }

      const existing = await prisma.order.findFirst({
        where: {
          orderNumber: { equals: orderNumberParam.trim(), mode: "insensitive" },
        },
        include: { items: true },
      });
      if (!existing) {
        return jsonWithCors(
          { error: "No matching order was found." },
          { status: 404 }
        );
      }

      const okToken = verifyOrderTrackingToken(
        tokenParam,
        existing.id,
        existing.orderNumber
      );
      const okPhone = phonesMatchForTracking(existing.customerPhone, phoneParam);
      if (!adminSession && !okToken && !okPhone) {
        return jsonWithCors(
          { error: "No matching order was found. Please check your order number and phone number." },
          { status: 404 }
        );
      }

      const trackingToken = createOrderTrackingToken(
        existing.id,
        existing.orderNumber
      );
      const extra: PublicTrackingExtra = { trackingToken };
      const branch = await prisma.branch.findUnique({ where: { id: existing.branchId } });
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
      const safeOrder = adminSession
        ? existing
        : sanitizePublicOrder(existing, extra);
      if (existing.paymentStatus === "PAID") {
        return jsonWithCors({ paid: true, trackingToken, order: safeOrder });
      }
      if (existing.paymentIntentId.startsWith("cs_")) {
        targetSessionId = existing.paymentIntentId;
      } else {
        return jsonWithCors({ paid: false, trackingToken, order: safeOrder });
      }
    }

    if (!targetSessionId) {
      return jsonWithCors(
        { error: "session_id or orderNumber is required" },
        { status: 400 }
      );
    }

    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(targetSessionId);

    const orderId = session.metadata?.orderId;
    const order = await prisma.order.findFirst({
      where: orderId
        ? { id: orderId }
        : { paymentIntentId: targetSessionId },
      include: { items: true },
    });

    if (!order) {
      return jsonWithCors({ error: "Order not found" }, { status: 404 });
    }

    const trackingToken = createOrderTrackingToken(order.id, order.orderNumber);
    const branch = await prisma.branch.findUnique({ where: { id: order.branchId } });
    const extra: PublicTrackingExtra = {
      trackingToken,
      ...(branch
        ? {
            pickupLocation: {
              name: branch.shortName,
              address: branch.address,
              cityStateZip: branch.cityStateZip,
              lat: branch.lat,
              lng: branch.lng,
              phone: branch.phone,
            },
          }
        : {}),
    };

    if (session.payment_status === "paid") {
      const resolvedPaymentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.id;

      const newlyPaid = order.paymentStatus !== "PAID";
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          paymentIntentId: resolvedPaymentId,
          status:
            order.status === "PAYMENT_PENDING" || order.status === "CREATED"
              ? "PAID"
              : order.status,
        },
        include: { items: true },
      });
      if (newlyPaid) {
        const pickupLabel =
          updated.branchId === "california-ave"
            ? "California Ave (5625 California Ave)"
            : "Panama Lane (3541 Panama Ln)";
        const dropLabel = updated.deliveryAddress || "Bakersfield, CA";
        const tasks: Array<Promise<unknown>> = [
          notifyOwners(
            `New Paid Order #${updated.orderNumber}`,
            `${updated.orderType} • $${updated.total.toFixed(2)} — ${updated.customerName} (${
              updated.branchId === "california-ave" ? "Cal Ave" : "Panama Ln"
            })`,
            { type: "ORDER_PAID", orderNumber: updated.orderNumber, branchId: updated.branchId }
          ),
          notifyCustomerOrder(
            updated.orderNumber,
            `Order #${updated.orderNumber} Confirmed`,
            "Your payment is confirmed and the Kwality kitchen has received your order.",
            { type: "ORDER_STATUS", orderNumber: updated.orderNumber, status: updated.status }
          ),
          broadcastOrderUpdate({
            type: "ORDER_PAID",
            orderNumber: updated.orderNumber,
            orderId: updated.id,
            status: updated.status,
            branchId: updated.branchId,
            includeDriversQueue: updated.orderType === "DELIVERY",
          }),
        ];
        if (updated.orderType === "DELIVERY") {
          tasks.push(
            notifyAllDrivers(
              `New Delivery #${updated.orderNumber}`,
              `Pickup: ${pickupLabel}\nDrop: ${dropLabel}`,
              {
                type: "NEW_DELIVERY_ORDER",
                orderId: updated.id,
                orderNumber: updated.orderNumber,
                branchId: updated.branchId,
                pickupAddress: pickupLabel,
                dropAddress: dropLabel,
              }
            )
          );
        }
        await Promise.all(tasks);
      }
      return jsonWithCors({
        paid: true,
        trackingToken,
        order: adminSession
          ? updated
          : sanitizePublicOrder(updated, extra),
      });
    }

    return jsonWithCors({
      paid: false,
      trackingToken,
      order: adminSession ? order : sanitizePublicOrder(order, extra),
    });
  } catch (err) {
    console.error("Stripe verification error:", err);
    return jsonWithCors(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not verify Stripe payment status.",
      },
      { status: 500 }
    );
  }
}
