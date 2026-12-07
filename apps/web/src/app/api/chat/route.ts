import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";

interface ChatAction {
  label: string;
  href: string;
}

export async function POST(req: NextRequest) {
  const { message } = (await req.json()) as { message?: string };
  const text = (message || "").trim();
  const lower = text.toLowerCase();

  // 1. Check if user entered an order number like KW1084
  const orderMatch = text.match(/kw\d{3,6}/i);
  if (orderMatch) {
    const orderNum = orderMatch[0].toUpperCase();
    const order = await prisma.order.findFirst({
      where: { orderNumber: { equals: orderNum, mode: "insensitive" } },
      include: { branch: true },
    });
    if (order) {
      return NextResponse.json({
        reply: `Order #${order.orderNumber} (${order.orderType} • ${order.branch.shortName}) is currently **${order.status.replaceAll("_", " ")}**. Total: $${order.total.toFixed(2)}.`,
        actions: [{ label: "Track Order Details", href: "/order#track" }],
      });
    }
    return NextResponse.json({
      reply: `I couldn't find order #${orderNum}. Please double-check your order number or visit our Order Tracking section.`,
      actions: [{ label: "Go to Order Tracker", href: "/order#track" }],
    });
  }

  // 2. Locations / hours / address / phone
  if (
    lower.includes("location") ||
    lower.includes("address") ||
    lower.includes("where") ||
    lower.includes("hour") ||
    lower.includes("open") ||
    lower.includes("phone") ||
    lower.includes("california") ||
    lower.includes("panama")
  ) {
    const branches = await prisma.branch.findMany();
    const summary = branches
      .map(
        (b) =>
          `• ${b.shortName}: ${b.address}, ${b.cityStateZip} | ${b.phone} (${b.hours})`
      )
      .join("\n");
    return NextResponse.json({
      reply: `We have two Bakersfield locations ready to serve you:\n${summary}`,
      actions: [
        { label: "View Locations & Maps", href: "/locations" },
        { label: "Order Online", href: "/order" },
      ],
    });
  }

  // 3. Catering
  if (
    lower.includes("catering") ||
    lower.includes("wedding") ||
    lower.includes("party") ||
    lower.includes("event") ||
    lower.includes("corporate")
  ) {
    return NextResponse.json({
      reply:
        "We cater weddings, birthdays, corporate luncheons, and family events for 25 to 500+ guests—with custom Indian banquet menus, live chaat counters, and Kwality Kulfi & Ice Cream bars!",
      actions: [{ label: "Request Catering Quote", href: "/catering" }],
    });
  }

  // 4. Promo / coupon / order help
  if (
    lower.includes("order") ||
    lower.includes("delivery") ||
    lower.includes("pickup") ||
    lower.includes("takeout") ||
    lower.includes("promo") ||
    lower.includes("coupon") ||
    lower.includes("discount")
  ) {
    const coupons = await prisma.coupon.findMany({ where: { active: true } });
    const promoText =
      coupons.length > 0
        ? ` Tip: Use promo code **${coupons[0].code}** (${coupons[0].description}).`
        : "";
    return NextResponse.json({
      reply: `You can order online for Pickup (20–25 min prep, $0 fee) or Delivery (within 8 miles, $3.99 fee) via Stripe.${promoText} To track an existing order, just type your order number (like KW1084).`,
      actions: [
        { label: "Start Online Order", href: "/order" },
        { label: "Delivery Info", href: "/delivery" },
        { label: "Pickup Info", href: "/takeout" },
      ],
    });
  }

  // 5. Ice cream / desserts / kulfi / falooda
  if (
    lower.includes("ice cream") ||
    lower.includes("kulfi") ||
    lower.includes("falooda") ||
    lower.includes("dessert") ||
    lower.includes("mango") ||
    lower.includes("rose")
  ) {
    const desserts = await prisma.menuItem.findMany({
      where: { section: "ice-cream" },
      take: 4,
    });
    const list = desserts
      .map((d) => `• ${d.name} ($${d.price.toFixed(2)})`)
      .join("\n");
    return NextResponse.json({
      reply: `Our creamery crafts small-batch Indian ice creams, kulfi & falooda! Guest favorites:\n${list}`,
      actions: [{ label: "Explore Ice Creams", href: "/ice-cream" }],
    });
  }

  // 6. Menu / specific dish / vegetarian search
  const isVegQuery = lower.includes("veg");
  const allItems = await prisma.menuItem.findMany();
  const matched = allItems.filter(
    (m) =>
      m.name.toLowerCase().includes(lower) ||
      m.category.toLowerCase().includes(lower) ||
      (isVegQuery && m.isVegetarian)
  );

  if (matched.length > 0 && !lower.includes("menu")) {
    const list = matched
      .slice(0, 4)
      .map((m) => `• ${m.name} — $${m.price.toFixed(2)}`)
      .join("\n");
    return NextResponse.json({
      reply: `Here's what I found on our menu:\n${list}`,
      actions: [{ label: "Customize & Order in Menu", href: "/menu" }],
    });
  }

  if (lower.includes("menu") || lower.includes("dish") || lower.includes("food") || lower.includes("popular")) {
    const popular = allItems.filter((m) => m.popular).slice(0, 4);
    const list = popular
      .map((m) => `• ${m.name} — $${m.price.toFixed(2)}`)
      .join("\n");
    return NextResponse.json({
      reply: `Here are some of our most popular dishes in Bakersfield:\n${list}`,
      actions: [
        { label: "View Full Menu", href: "/menu" },
        { label: "Ice Creams & Kulfi", href: "/ice-cream" },
      ],
    });
  }

  // 7. Track prompt
  if (lower.includes("track")) {
    return NextResponse.json({
      reply:
        "Sure! Type your order number right here (for example: KW1084) and I'll look up its live kitchen & delivery status.",
      actions: [{ label: "Open Order Tracker", href: "/order#track" }],
    });
  }

  // Default friendly assistant fallback
  return NextResponse.json({
    reply:
      "I can help you browse our Indian cuisine & ice cream menu, find our California Ave or Panama Ln locations, help place a pickup/delivery order, track an order (just enter e.g. KW1084), or request catering!",
    actions: [
      { label: "Browse Menu", href: "/menu" },
      { label: "Order Online", href: "/order" },
      { label: "Locations", href: "/locations" },
    ],
  });
}
