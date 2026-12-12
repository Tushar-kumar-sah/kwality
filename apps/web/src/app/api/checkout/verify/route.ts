import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { getStripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sessionIdParam = req.nextUrl.searchParams.get("session_id");
    const orderNumberParam = req.nextUrl.searchParams.get("orderNumber");

    let targetSessionId = sessionIdParam;

    if (!targetSessionId && orderNumberParam) {
      const existing = await prisma.order.findFirst({
        where: {
          orderNumber: { equals: orderNumberParam, mode: "insensitive" },
        },
        include: { items: true },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Order not found" },
          { status: 404 }
        );
      }
      if (existing.paymentStatus === "PAID") {
        return NextResponse.json({ paid: true, order: existing });
      }
      if (existing.paymentIntentId.startsWith("cs_")) {
        targetSessionId = existing.paymentIntentId;
      } else {
        return NextResponse.json({ paid: false, order: existing });
      }
    }

    if (!targetSessionId) {
      return NextResponse.json(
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
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (session.payment_status === "paid") {
      const resolvedPaymentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.id;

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
      return NextResponse.json({ paid: true, order: updated });
    }

    return NextResponse.json({ paid: false, order });
  } catch (err) {
    console.error("Stripe verification error:", err);
    return NextResponse.json(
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
