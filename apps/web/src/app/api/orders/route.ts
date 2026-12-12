import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  createValidatedOrder,
  type CheckoutPayload,
} from "@/lib/orderBuilder";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get("orderNumber");
  if (orderNumber) {
    const found = await prisma.order.findFirst({
      where: {
        orderNumber: { equals: orderNumber, mode: "insensitive" },
      },
      include: { items: true },
    });
    if (!found) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order: found });
  }

  const orders = await prisma.order.findMany({
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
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
