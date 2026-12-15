import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest } from "@/lib/adminServerAuth";
import { sanitizePublicOrder } from "@/lib/publicOrder";
import { getStripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sessionIdParam = req.nextUrl.searchParams.get("session_id");
    const orderNumberParam = req.nextUrl.searchParams.get("orderNumber");

    let targetSessionId = sessionIdParam;

    const adminSession = await requireAdminRequest(req);

    if (!targetSessionId && orderNumberParam) {
      const existing = await prisma.order.findFirst({
        where: {
          orderNumber: { equals: orderNumberParam.trim(), mode: "insensitive" },
        },
        include: { items: true },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Order not found" },
          { status: 404 }
        );
      }
      const safeOrder = adminSession ? existing : sanitizePublicOrder(existing);
      if (existing.paymentStatus === "PAID") {
        return NextResponse.json({ paid: true, order: safeOrder });
      }
      if (existing.paymentIntentId.startsWith("cs_")) {
        targetSessionId = existing.paymentIntentId;
      } else {
        return NextResponse.json({ paid: false, order: safeOrder });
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
      return NextResponse.json({
        paid: true,
        order:
          adminSession || sessionIdParam
            ? updated
            : sanitizePublicOrder(updated),
      });
    }

    return NextResponse.json({
      paid: false,
      order:
        adminSession || sessionIdParam
          ? order
          : sanitizePublicOrder(order),
    });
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
