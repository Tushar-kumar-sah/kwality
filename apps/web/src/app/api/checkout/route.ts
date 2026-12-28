import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@kwality/shared/prisma";
import {
  createValidatedOrder,
  type CheckoutPayload,
} from "@/lib/orderBuilder";
import { createOrderTrackingToken } from "@/lib/orderTrackingAuth";
import { getStripeClient } from "@/lib/stripe";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CheckoutPayload & {
      successUrl?: string;
      cancelUrl?: string;
    };

    const result = await createValidatedOrder(body, "PENDING");
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: CORS_HEADERS }
      );
    }

    const { order, branch, appliedCoupon, cents } = result;
    const stripe = getStripeClient();

    const origin =
      req.headers.get("origin") ||
      req.nextUrl.origin ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
      order.items.map((item) => {
        const descParts = [item.variation, item.spiceLevel, ...item.addons].filter(
          Boolean
        );
        return {
          price_data: {
            currency: "usd",
            product_data: {
              name: item.name,
              ...(descParts.length > 0
                ? { description: descParts.join(" • ") }
                : {}),
            },
            unit_amount: Math.round(item.unitPrice * 100),
          },
          quantity: item.quantity,
        };
      });

    if (cents.taxCents > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: {
            name: "California Sales Tax (8.25%)",
          },
          unit_amount: cents.taxCents,
        },
        quantity: 1,
      });
    }

    if (cents.deliveryFeeCents > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: {
            name: `Local Delivery — ${branch.shortName}`,
          },
          unit_amount: cents.deliveryFeeCents,
        },
        quantity: 1,
      });
    }

    if (cents.tipCents > 0) {
      lineItems.push({
        price_data: {
          currency: "usd",
          product_data: {
            name:
              order.orderType === "DELIVERY"
                ? "Driver Tip (100% goes to your driver)"
                : "Kitchen Team Tip (100% goes to staff)",
          },
          unit_amount: cents.tipCents,
        },
        quantity: 1,
      });
    }

    let discounts: Stripe.Checkout.SessionCreateParams.Discount[] | undefined;
    if (cents.discountCents > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: cents.discountCents,
        currency: "usd",
        duration: "once",
        name: appliedCoupon || "Kwality Promo Discount",
      });
      discounts = [{ coupon: coupon.id }];
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: lineItems,
        ...(discounts ? { discounts } : {}),
        customer_email:
          order.customerEmail && order.customerEmail !== "guest@example.com"
            ? order.customerEmail
            : undefined,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          branchId: order.branchId,
        },
        payment_intent_data: {
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            branchId: order.branchId,
          },
        },
        success_url:
          body.successUrl ||
          `${origin}/order?session_id={CHECKOUT_SESSION_ID}&order=${encodeURIComponent(
            order.orderNumber
          )}`,
        cancel_url:
          body.cancelUrl ||
          `${origin}/order?canceled=1&order=${encodeURIComponent(
            order.orderNumber
          )}`,
      },
      {
        idempotencyKey: `kwality-checkout-${order.id}`,
      }
    );

    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: { paymentIntentId: session.id },
      include: { items: true },
    });

    return NextResponse.json(
      {
        url: session.url,
        sessionId: session.id,
        trackingToken: createOrderTrackingToken(
          updatedOrder.id,
          updatedOrder.orderNumber
        ),
        order: updatedOrder,
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("Stripe checkout creation error:", err);
    const rawMsg = err instanceof Error ? err.message : "";
    const isInternalDbError =
      rawMsg.includes("prisma.") ||
      rawMsg.includes("Unique constraint") ||
      rawMsg.includes("invocation:");
    return NextResponse.json(
      {
        error: isInternalDbError
          ? "Unable to create your order right now. Please try again in a moment."
          : rawMsg || "Could not initialize Stripe checkout session.",
      },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
