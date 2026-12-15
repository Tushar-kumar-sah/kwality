import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";
import { sanitizePublicOrder } from "@/lib/publicOrder";
import {
  createValidatedOrder,
  type CheckoutPayload,
} from "@/lib/orderBuilder";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get("orderNumber");
  const adminSession = await requireAdminRequest(req);

  if (orderNumber) {
    const found = await prisma.order.findFirst({
      where: {
        orderNumber: { equals: orderNumber.trim(), mode: "insensitive" },
      },
      include: { items: true },
    });
    if (!found) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (adminSession) {
      return NextResponse.json({ order: found });
    }

    // Public tracking returns status, schedule, items, and totals only (never customer PII or Stripe IDs)
    return NextResponse.json({ order: sanitizePublicOrder(found) });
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
