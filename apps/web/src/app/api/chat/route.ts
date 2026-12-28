import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { ALLERGEN_DISCLAIMER, SERVICE_TIMING } from "@kwality/shared";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function chatJson(body: unknown) {
  return NextResponse.json(body, { headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const { message } = (await req.json()) as { message?: string };
  const text = (message || "").trim();
  const lower = text.toLowerCase();

  // 1. Order tracking privacy: never leak order status from a bare order number in chat
  const orderMatch = text.match(/kw\d{3,6}/i);
  if (orderMatch || lower.includes("track")) {
    return chatJson({
      reply:
        "For your privacy, I can't look up order details inside chat. Please open the Order Tracker and enter your order number along with the phone number used at checkout (or use your signed confirmation link).",
      actions: [{ label: "Open Order Tracker", href: "/order#track" }],
    });
  }

  // 2. Allergens / dietary safety
  if (
    lower.includes("allerg") ||
    lower.includes("nut") ||
    lower.includes("gluten") ||
    lower.includes("dairy") ||
    lower.includes("vegan") ||
    lower.includes("celiac")
  ) {
    return chatJson({
      reply: `${ALLERGEN_DISCLAIMER} Please call California Ave (+1 661-447-4088) or Panama Ln (+1 661-501-1317) before ordering so our kitchen can confirm ingredients for your specific dish.`,
      actions: [
        { label: "View Locations & Phone Numbers", href: "/locations" },
        { label: "Browse Menu", href: "/menu" },
      ],
    });
  }

  // 3. Locations / hours / address / phone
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
    return chatJson({
      reply: `We have two Bakersfield locations:\n${summary}`,
      actions: [
        { label: "View Locations & Maps", href: "/locations" },
        { label: "Order Online", href: "/order" },
      ],
    });
  }

  // 4. Catering
  if (
    lower.includes("catering") ||
    lower.includes("wedding") ||
    lower.includes("party") ||
    lower.includes("event") ||
    lower.includes("corporate")
  ) {
    return chatJson({
      reply:
        "We cater weddings, birthdays, corporate luncheons, and family events for 25 to 500+ guests—with custom Indian banquet menus, live chaat counters, and Kwality Kulfi & Ice Cream bars!",
      actions: [{ label: "Request Catering Quote", href: "/catering" }],
    });
  }

  // 5. Promo / coupon / order help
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
        ? ` Current promo: **${coupons[0].code}** (${coupons[0].description}).`
        : "";
    return chatJson({
      reply: `Order online for Pickup (${SERVICE_TIMING.PICKUP.rangeLabel} ready, $0 fee) or Delivery (${SERVICE_TIMING.DELIVERY.rangeLabel} arrival, within 8 miles, $3.99 fee) via Stripe.${promoText} Prices are confirmed server-side at checkout.`,
      actions: [
        { label: "Start Online Order", href: "/order" },
        { label: "Delivery Info", href: "/delivery" },
        { label: "Pickup Info", href: "/takeout" },
      ],
    });
  }

  // 6. Ice cream / desserts / kulfi / falooda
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
    return chatJson({
      reply: `Our creamery crafts small-batch Indian ice creams, kulfi & falooda! Scoops, pints & quarts let you pick your flavor on the item page.\n${list}`,
      actions: [{ label: "Explore Ice Creams", href: "/ice-cream" }],
    });
  }

  // 7. Menu / specific dish / vegetarian search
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
    return chatJson({
      reply: `Here's what I found (prices confirmed at checkout):\n${list}`,
      actions: [{ label: "Customize & Order in Menu", href: "/menu" }],
    });
  }

  if (
    lower.includes("menu") ||
    lower.includes("dish") ||
    lower.includes("food") ||
    lower.includes("popular")
  ) {
    const popular = allItems.filter((m) => m.popular).slice(0, 4);
    const list = popular
      .map((m) => `• ${m.name} — $${m.price.toFixed(2)}`)
      .join("\n");
    return chatJson({
      reply: `Here are some of our popular dishes in Bakersfield:\n${list}`,
      actions: [
        { label: "View Full Menu", href: "/menu" },
        { label: "Ice Creams & Kulfi", href: "/ice-cream" },
      ],
    });
  }

  return chatJson({
    reply:
      "I'm an automated assistant for Kwality Bakersfield. I can help you browse the menu, find our California Ave or Panama Ln hours, place a pickup/delivery order, or request catering. For allergies or active order help, please call the branch directly.",
    actions: [
      { label: "Browse Menu", href: "/menu" },
      { label: "Order Online", href: "/order" },
      { label: "Locations", href: "/locations" },
    ],
  });
}
