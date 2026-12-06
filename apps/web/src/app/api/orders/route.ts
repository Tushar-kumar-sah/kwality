import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import type { ItemVariation, ItemAddon } from "@kwality/shared";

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
  const body = await req.json();

  const branch = await prisma.branch.findUnique({
    where: { id: String(body.branchId || "") },
  });
  if (!branch) {
    return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  }
  if (branch.isOrderingPaused) {
    return NextResponse.json(
      { error: `${branch.shortName} is currently pausing online orders.` },
      { status: 409 }
    );
  }

  const menuIds = (body.items ?? []).map(
    (i: { menuItemId: string }) => i.menuItemId
  );
  const dbMenuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuIds } },
  });

  const validatedItems: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    variation?: string;
    addons: string[];
    spiceLevel?: string;
    specialInstructions?: string;
  }> = [];
  let subtotal = 0;

  for (const cartItem of body.items ?? []) {
    const menuItem = dbMenuItems.find((m) => m.id === cartItem.menuItemId);
    if (!menuItem) continue;

    let unitPrice = menuItem.price;
    const variations = menuItem.variations as ItemVariation[] | null;
    if (cartItem.variation && variations) {
      const v = variations.find((vr) => vr.name === cartItem.variation);
      if (v) unitPrice += v.priceDelta;
    }
    const addons = menuItem.addons as ItemAddon[] | null;
    if (Array.isArray(cartItem.addons) && addons) {
      for (const addonName of cartItem.addons) {
        const ad = addons.find((a) => a.name === addonName);
        if (ad) unitPrice += ad.price;
      }
    }

    const qty = Math.max(1, Number(cartItem.quantity) || 1);
    subtotal += unitPrice * qty;
    validatedItems.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      quantity: qty,
      unitPrice: Number(unitPrice.toFixed(2)),
      variation: cartItem.variation,
      addons: Array.isArray(cartItem.addons) ? cartItem.addons : [],
      spiceLevel: cartItem.spiceLevel,
      specialInstructions: cartItem.specialInstructions,
    });
  }

  if (validatedItems.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  let discount = 0;
  let appliedCoupon: string | undefined;
  if (body.couponCode) {
    const coupon = await prisma.coupon.findFirst({
      where: {
        active: true,
        code: { equals: String(body.couponCode), mode: "insensitive" },
      },
    });
    if (
      coupon &&
      (coupon.branchId === "ALL" || coupon.branchId === branch.id) &&
      subtotal >= coupon.minOrder
    ) {
      discount =
        coupon.discountType === "PERCENT"
          ? subtotal * (coupon.value / 100)
          : coupon.value;
      appliedCoupon = coupon.code;
      await prisma.coupon.update({
        where: { id: coupon.id },
        data: { usageCount: { increment: 1 } },
      });
    }
  }

  const deliveryFee = body.orderType === "DELIVERY" ? branch.deliveryFee : 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = Number((taxableAmount * 0.0825).toFixed(2));
  const total = Number((taxableAmount + tax + deliveryFee).toFixed(2));

  const orderCount = await prisma.order.count();
  const nextNum = 1087 + orderCount;

  const newOrder = await prisma.order.create({
    data: {
      id: `ord-${Date.now()}`,
      orderNumber: `KW${nextNum}`,
      branchId: branch.id,
      customerName: body.customerName || "Guest Customer",
      customerPhone: body.customerPhone || "(661) 555-0100",
      customerEmail: body.customerEmail || "guest@example.com",
      orderType: body.orderType === "DELIVERY" ? "DELIVERY" : "PICKUP",
      deliveryAddress:
        body.orderType === "DELIVERY" ? body.deliveryAddress : null,
      scheduledTime: body.scheduledTime || "ASAP",
      subtotal: Number(subtotal.toFixed(2)),
      tax,
      deliveryFee,
      discount: Number(discount.toFixed(2)),
      total,
      couponCode: appliedCoupon,
      paymentStatus: "PAID",
      paymentIntentId: `pi_stripe_${Date.now()}`,
      status: "PAID",
      notes: body.notes || null,
      items: {
        create: validatedItems,
      },
    },
    include: { items: true },
  });

  return NextResponse.json({ order: newOrder }, { status: 201 });
}
