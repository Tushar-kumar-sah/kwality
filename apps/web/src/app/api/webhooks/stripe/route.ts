import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@kwality/shared/prisma";
import { getStripeClient } from "@/lib/stripe";
import {
  notifyAllDrivers,
  notifyCustomerOrder,
  notifyOwners,
} from "@/lib/pushNotifications";
import { broadcastOrderUpdate } from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const rawBody = await req.text();

    let sessionId: string | null = null;

    if (webhookSecret) {
      const sig = req.headers.get("stripe-signature");
      if (!sig) {
        return NextResponse.json(
          { error: "Missing stripe-signature" },
          { status: 400 }
        );
      }
      const event = stripe.webhooks.constructEvent(
        rawBody,
        sig,
        webhookSecret
      );
      if (event.type === "checkout.session.completed") {
        const s = event.data.object as Stripe.Checkout.Session;
        sessionId = s.id;
      }
    } else if (process.env.NODE_ENV === "production") {
      console.error("STRIPE_WEBHOOK_SECRET is missing in production; rejecting unverified webhook.");
      return NextResponse.json(
        { error: "Webhook signature verification is not configured." },
        { status: 503 }
      );
    } else {
      const parsed = JSON.parse(rawBody) as {
        type?: string;
        data?: { object?: { id?: string } };
      };
      if (
        parsed.type === "checkout.session.completed" &&
        parsed.data?.object?.id
      ) {
        sessionId = parsed.data.object.id;
      }
    }

    if (sessionId) {
      // Always re-verify session status directly from Stripe API
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === "paid") {
        const orderId = session.metadata?.orderId;
        const order = await prisma.order.findFirst({
          where: orderId ? { id: orderId } : { paymentIntentId: session.id },
        });
        if (order) {
          const newlyPaid = order.paymentStatus !== "PAID";
          const nextStatus =
            order.status === "PAYMENT_PENDING" || order.status === "CREATED"
              ? "PAID"
              : order.status;
          await prisma.order.update({
            where: { id: order.id },
            data: {
              paymentStatus: "PAID",
              paymentIntentId:
                typeof session.payment_intent === "string"
                  ? session.payment_intent
                  : session.id,
              status: nextStatus,
            },
          });
          if (newlyPaid) {
            const pickupLabel =
              order.branchId === "california-ave"
                ? "California Ave (5625 California Ave)"
                : "Panama Lane (3541 Panama Ln)";
            const dropLabel = order.deliveryAddress || "Bakersfield, CA";
            const tasks: Array<Promise<unknown>> = [
              notifyOwners(
                `New Paid Order #${order.orderNumber}`,
                `${order.orderType} • $${order.total.toFixed(2)} — ${order.customerName} (${
                  order.branchId === "california-ave" ? "Cal Ave" : "Panama Ln"
                })`,
                { type: "ORDER_PAID", orderNumber: order.orderNumber, branchId: order.branchId }
              ),
              notifyCustomerOrder(
                order.orderNumber,
                `Order #${order.orderNumber} Confirmed`,
                "Your payment is confirmed and the Kwality kitchen has received your order.",
                { type: "ORDER_STATUS", orderNumber: order.orderNumber, status: nextStatus }
              ),
              broadcastOrderUpdate({
                type: "ORDER_PAID",
                orderNumber: order.orderNumber,
                orderId: order.id,
                status: nextStatus,
                branchId: order.branchId,
                includeDriversQueue: order.orderType === "DELIVERY",
              }),
            ];
            if (order.orderType === "DELIVERY") {
              tasks.push(
                notifyAllDrivers(
                  `New Delivery #${order.orderNumber}`,
                  `Pickup: ${pickupLabel}\nDrop: ${dropLabel}`,
                  {
                    type: "NEW_DELIVERY_ORDER",
                    orderId: order.id,
                    orderNumber: order.orderNumber,
                    branchId: order.branchId,
                    pickupAddress: pickupLabel,
                    dropAddress: dropLabel,
                  }
                )
              );
            }
            await Promise.all(tasks);
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook error:", err);
    return NextResponse.json(
      { error: "Webhook verification failed" },
      { status: 400 }
    );
  }
}
