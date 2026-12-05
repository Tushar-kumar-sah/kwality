import { NextRequest, NextResponse } from "next/server";
import { readDatabase, writeDatabase } from "@kwality/shared/store";
import type { Order, OrderItem } from "@kwality/shared";

export async function GET(req: NextRequest) {
  const db = readDatabase();
  const orderNumber = req.nextUrl.searchParams.get("orderNumber");
  if (orderNumber) {
    const found = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase()
    );
    if (!found) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order: found });
  }
  return NextResponse.json({ orders: db.orders });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = readDatabase();

  const branch = db.branches.find((b) => b.id === body.branchId);
  if (!branch) {
    return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  }
  if (branch.isOrderingPaused) {
    return NextResponse.json(
      { error: `${branch.shortName} is currently pausing online orders.` },
      { status: 409 }
    );
  }

  // Server-side price validation
  const validatedItems: OrderItem[] = [];
  let subtotal = 0;

  for (const cartItem of body.items ?? []) {
    const menuItem = db.menuItems.find((m) => m.id === cartItem.menuItemId);
    if (!menuItem) continue;

    let unitPrice = menuItem.price;
    if (cartItem.variation && menuItem.variations) {
      const v = menuItem.variations.find((vr) => vr.name === cartItem.variation);
      if (v) unitPrice += v.priceDelta;
    }
    if (Array.isArray(cartItem.addons) && menuItem.addons) {
      for (const addonName of cartItem.addons) {
        const ad = menuItem.addons.find((a) => a.name === addonName);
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
      addons: cartItem.addons,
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
    const coupon = db.coupons.find(
      (c) =>
        c.active &&
        c.code.toUpperCase() === String(body.couponCode).toUpperCase() &&
        (c.branchId === "ALL" || c.branchId === branch.id) &&
        subtotal >= c.minOrder
    );
    if (coupon) {
      discount =
        coupon.discountType === "PERCENT"
          ? subtotal * (coupon.value / 100)
          : coupon.value;
      coupon.usageCount += 1;
      appliedCoupon = coupon.code;
    }
  }

  const deliveryFee = body.orderType === "DELIVERY" ? branch.deliveryFee : 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = Number((taxableAmount * 0.0825).toFixed(2));
  const total = Number((taxableAmount + tax + deliveryFee).toFixed(2));
  const nextNum = 1087 + db.orders.length;

  const newOrder: Order = {
    id: `ord-${Date.now()}`,
    orderNumber: `KW${nextNum}`,
    branchId: branch.id,
    customerName: body.customerName || "Guest Customer",
    customerPhone: body.customerPhone || "(661) 555-0100",
    customerEmail: body.customerEmail || "guest@example.com",
    orderType: body.orderType === "DELIVERY" ? "DELIVERY" : "PICKUP",
    deliveryAddress: body.orderType === "DELIVERY" ? body.deliveryAddress : undefined,
    scheduledTime: body.scheduledTime || "ASAP",
    items: validatedItems,
    subtotal: Number(subtotal.toFixed(2)),
    tax,
    deliveryFee,
    discount: Number(discount.toFixed(2)),
    total,
    couponCode: appliedCoupon,
    paymentStatus: "PAID",
    paymentIntentId: `pi_stripe_${Date.now()}`,
    status: "PAID",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    notes: body.notes,
  };

  db.orders.unshift(newOrder);
  writeDatabase(db);

  return NextResponse.json({ order: newOrder }, { status: 201 });
}
