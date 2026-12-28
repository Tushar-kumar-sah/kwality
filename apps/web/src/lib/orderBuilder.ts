import { prisma } from "@kwality/shared/prisma";
import {
  extractValidFlavorSelection,
  getIceCreamFlavorRule,
  type ItemVariation,
  type ItemAddon,
} from "@kwality/shared";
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
  deliveryUnit?: string;
  deliveryCity?: string;
  deliveryZip?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryInstructions?: string;
  scheduledTime?: string;
  couponCode?: string | null;
  tip?: number;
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

    const flavorRule = getIceCreamFlavorRule(menuItem.id);
    if (flavorRule) {
      const picked = extractValidFlavorSelection(cartItem.variation, flavorRule);
      if (picked.length === 0) {
        return {
          error: `Please select ${flavorRule.max === 1 ? "a flavor" : `1–${flavorRule.max} flavors`} for ${menuItem.name}.`,
          status: 400 as const,
        };
      }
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
  const unitClean = isDelivery && body.deliveryUnit ? body.deliveryUnit.trim() : "";
  const cityClean = isDelivery && body.deliveryCity ? body.deliveryCity.trim() : "";
  const zipClean = isDelivery && body.deliveryZip ? body.deliveryZip.trim() : "";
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
  const rawStreet = isDelivery ? (body.deliveryAddress || "").trim() : "";
  const composedAddress = isDelivery
    ? [
        rawStreet,
        unitClean ? unitClean : null,
        cityClean && !rawStreet.toLowerCase().includes(cityClean.toLowerCase())
          ? `${cityClean}, CA`
          : null,
        zipClean && !rawStreet.includes(zipClean) ? zipClean : null,
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  let formattedDeliveryAddress = isDelivery ? composedAddress || rawStreet : null;

  if (isDelivery && !rawStreet) {
    return {
      error: "Please enter a delivery street address.",
      status: 400 as const,
    };
  }
  if (isDelivery && zipClean && !/^\d{5}(-\d{4})?$/.test(zipClean)) {
    return {
      error: "Please enter a valid 5-digit ZIP code.",
      status: 400 as const,
    };
  }

  if (isDelivery && formattedDeliveryAddress) {
    if (deliveryLat === null || deliveryLng === null) {
      const geo = await geocodeAddress(
        [rawStreet, cityClean || "Bakersfield", "CA", zipClean].filter(Boolean).join(", ")
      );
      if (geo) {
        deliveryLat = geo.lat;
        deliveryLng = geo.lng;
        formattedDeliveryAddress = unitClean
          ? `${geo.formattedAddress} (${unitClean})`
          : geo.formattedAddress;
      }
    } else if (unitClean && !formattedDeliveryAddress.toLowerCase().includes(unitClean.toLowerCase())) {
      formattedDeliveryAddress = `${formattedDeliveryAddress} (${unitClean})`;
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
  // California sales tax applies to prepared food after discount, never to optional tips
  const taxCents = Math.round(taxableCents * 0.0825);
  const rawTip =
    typeof body.tip === "number" && Number.isFinite(body.tip)
      ? Math.min(500, Math.max(0, body.tip))
      : 0;
  const tipCents = Math.round(rawTip * 100);
  const totalCents = taxableCents + taxCents + deliveryFeeCents + tipCents;

  const existingOrderNumbers = await prisma.order.findMany({
    select: { orderNumber: true },
  });
  let maxNum = 1086;
  for (const row of existingOrderNumbers) {
    const match = String(row.orderNumber || "").match(/^KW(\d+)$/i);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) maxNum = parsed;
    }
  }

  const createOrderRecord = (orderNumber: string) =>
    prisma.order.create({
      data: {
        id: `ord-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        orderNumber,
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
        tip: Number((tipCents / 100).toFixed(2)),
        refundedAmount: 0,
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

  let order: Awaited<ReturnType<typeof createOrderRecord>> | null = null;
  let nextNum = maxNum + 1;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      order = await createOrderRecord(`KW${nextNum}`);
      break;
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      const msg = err instanceof Error ? err.message : "";
      if (
        (code === "P2002" || msg.includes("Unique constraint")) &&
        attempt < 9
      ) {
        nextNum += 1;
        continue;
      }
      throw err;
    }
  }

  if (!order) {
    return {
      error: "Could not allocate a unique order number. Please retry.",
      status: 500 as const,
    };
  }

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
      tipCents,
      totalCents,
    },
  };
}
