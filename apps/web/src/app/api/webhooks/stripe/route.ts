import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@kwality/shared/prisma";
import { getStripeClient } from "@/lib/stripe";
import { notifyCustomerOrder, notifyOwners } from "@/lib/pushNotifications";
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
            await Promise.all([
              notifyOwners(
                `New Paid Order #${order.orderNumber}`,
                `${order.orderType} • $${order.total.toFixed(2)} — ${order.customerName}`,
                { type: "ORDER_PAID", orderNumber: order.orderNumber }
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
            ]);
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
