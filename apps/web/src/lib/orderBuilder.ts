import { prisma } from "@kwality/shared/prisma";
import type { ItemVariation, ItemAddon } from "@kwality/shared";
import { geocodeAddress, haversineMiles } from "./geo";
import { notifyOwners } from "./pushNotifications";
import { broadcastOrderUpdate } from "./realtimeBroadcast";

export interface CheckoutPayloadItem {
  menuItemId: string;
  quantity?: number;
  variation?: string;
  addons?: string[];
  spiceLevel?: string;
  specialInstructions?: string;
}

export interface CheckoutPayload {
  branchId?: string;
  orderType?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryInstructions?: string;
  scheduledTime?: string;
  couponCode?: string | null;
  notes?: string;
  items?: CheckoutPayloadItem[];
}

export async function createValidatedOrder(
  body: CheckoutPayload,
  mode: "PAID" | "PENDING"
) {
  const branch = await prisma.branch.findUnique({
    where: { id: String(body.branchId || "") },
  });
  if (!branch) {
    return { error: "Invalid branch", status: 400 as const };
  }
  if (branch.isOrderingPaused) {
    return {
      error: `${branch.shortName} is currently pausing online orders.`,
      status: 409 as const,
    };
  }

  const menuIds = (body.items ?? []).map((i) => i.menuItemId);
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

  let subtotalCents = 0;

  for (const cartItem of body.items ?? []) {
    const menuItem = dbMenuItems.find((m) => m.id === cartItem.menuItemId);
    if (!menuItem) continue;
    if (!menuItem.availableBranches.includes(branch.id)) {
      return {
        error: `${menuItem.name} is currently unavailable at ${branch.shortName}.`,
        status: 409 as const,
      };
    }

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
    const unitCents = Math.round(unitPrice * 100);
    subtotalCents += unitCents * qty;

    validatedItems.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      quantity: qty,
      unitPrice: Number((unitCents / 100).toFixed(2)),
      variation: cartItem.variation,
      addons: Array.isArray(cartItem.addons) ? cartItem.addons : [],
      spiceLevel: cartItem.spiceLevel,
      specialInstructions: cartItem.specialInstructions,
    });
  }

  if (validatedItems.length === 0) {
    return { error: "Cart is empty", status: 400 as const };
  }

  const subtotal = subtotalCents / 100;
  let discountCents = 0;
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
      const rawDiscount =
        coupon.discountType === "PERCENT"
          ? subtotal * (coupon.value / 100)
          : coupon.value;
      discountCents = Math.min(subtotalCents, Math.round(rawDiscount * 100));
      appliedCoupon = coupon.code;
      await prisma.coupon.update({
        where: { id: coupon.id },
        data: { usageCount: { increment: 1 } },
      });
    }
  }

  const isDelivery = body.orderType === "DELIVERY";
  let deliveryLat =
    isDelivery &&
    typeof body.deliveryLat === "number" &&
    Number.isFinite(body.deliveryLat)
      ? body.deliveryLat
      : null;
  let deliveryLng =
    isDelivery &&
    typeof body.deliveryLng === "number" &&
    Number.isFinite(body.deliveryLng)
      ? body.deliveryLng
      : null;
  let formattedDeliveryAddress = isDelivery
    ? (body.deliveryAddress || "").trim()
    : null;

  if (isDelivery && formattedDeliveryAddress) {
    if (deliveryLat === null || deliveryLng === null) {
      const geo = await geocodeAddress(formattedDeliveryAddress);
      if (geo) {
        deliveryLat = geo.lat;
        deliveryLng = geo.lng;
        formattedDeliveryAddress = geo.formattedAddress;
      }
    }
    if (deliveryLat !== null && deliveryLng !== null) {
      const distance = haversineMiles(
        deliveryLat,
        deliveryLng,
        branch.lat,
        branch.lng
      );
      if (distance > branch.deliveryRadiusMiles) {
        const allBranches = await prisma.branch.findMany();
        const closer = allBranches
          .map((b) => ({
            branch: b,
            dist: haversineMiles(deliveryLat!, deliveryLng!, b.lat, b.lng),
          }))
          .find((entry) => entry.branch.id !== branch.id && entry.dist <= entry.branch.deliveryRadiusMiles);
        return {
          error: closer
            ? `Address is ${distance.toFixed(1)} mi from ${branch.shortName} (max ${branch.deliveryRadiusMiles} mi). Switch to ${closer.branch.shortName} (${closer.dist.toFixed(1)} mi away) or choose Pickup.`
            : `Address is ${distance.toFixed(1)} mi from ${branch.shortName}, outside our ${branch.deliveryRadiusMiles}-mile delivery radius. Please choose Pickup.`,
          status: 409 as const,
        };
      }
    }
  }

  const deliveryFeeCents = isDelivery ? Math.round(branch.deliveryFee * 100) : 0;
  const taxableCents = Math.max(0, subtotalCents - discountCents);
  const taxCents = Math.round(taxableCents * 0.0825);
  const totalCents = taxableCents + taxCents + deliveryFeeCents;

  const orderCount = await prisma.order.count();
  const nextNum = 1087 + orderCount;

  const order = await prisma.order.create({
    data: {
      id: `ord-${Date.now()}`,
      orderNumber: `KW${nextNum}`,
      branchId: branch.id,
      customerName: body.customerName || "Guest Customer",
      customerPhone: body.customerPhone || "(661) 555-0100",
      customerEmail: body.customerEmail || "guest@example.com",
      orderType: isDelivery ? "DELIVERY" : "PICKUP",
      deliveryAddress: isDelivery ? formattedDeliveryAddress : null,
      deliveryLat,
      deliveryLng,
      deliveryInstructions:
        isDelivery && typeof body.deliveryInstructions === "string"
          ? body.deliveryInstructions.trim() || null
          : null,
      scheduledTime: body.scheduledTime || "ASAP",
      subtotal: Number((subtotalCents / 100).toFixed(2)),
      tax: Number((taxCents / 100).toFixed(2)),
      deliveryFee: Number((deliveryFeeCents / 100).toFixed(2)),
      discount: Number((discountCents / 100).toFixed(2)),
      total: Number((totalCents / 100).toFixed(2)),
      couponCode: appliedCoupon,
      paymentStatus: mode === "PAID" ? "PAID" : "PENDING",
      paymentIntentId:
        mode === "PAID" ? `pi_stripe_${Date.now()}` : "pending_checkout",
      status: mode === "PAID" ? "PAID" : "PAYMENT_PENDING",
      notes: body.notes || null,
      items: {
        create: validatedItems,
      },
    },
    include: { items: true },
  });

  if (mode === "PAID") {
    void notifyOwners(
      `New Paid Order #${order.orderNumber}`,
      `${order.orderType} at ${branch.shortName} • $${order.total.toFixed(2)}`,
      { type: "ORDER_PAID", orderNumber: order.orderNumber }
    );
    await broadcastOrderUpdate({
      type: "ORDER_PAID",
      orderNumber: order.orderNumber,
      orderId: order.id,
      status: order.status,
      branchId: branch.id,
      includeDriversQueue: order.orderType === "DELIVERY",
    });
  }

  return {
    order,
    branch,
    appliedCoupon,
    cents: {
      subtotalCents,
      discountCents,
      taxCents,
      deliveryFeeCents,
      totalCents,
    },
  };
}
