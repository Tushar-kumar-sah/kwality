import type { BranchId, OrderType } from "./types";

export const KWALITY_SITE_URL = "https://www.kwalitybakersfield.com";
export const KWALITY_SUPPORT_EMAIL = "info@kwalitybakersfield.com";
export const KWALITY_TIMEZONE = "America/Los_Angeles";

export const SERVICE_TIMING: Record<
  OrderType,
  {
    minMinutes: number;
    maxMinutes: number;
    rangeLabel: string;
    asapLabel: string;
    estimateHeading: string;
  }
> = {
  PICKUP: {
    minMinutes: 20,
    maxMinutes: 25,
    rangeLabel: "20–25 minutes",
    asapLabel: "ASAP Pickup Ready (20–25 mins)",
    estimateHeading: "Estimated pickup-ready time",
  },
  DELIVERY: {
    minMinutes: 30,
    maxMinutes: 40,
    rangeLabel: "30–40 minutes",
    asapLabel: "ASAP Delivery Arrival (30–40 mins)",
    estimateHeading: "Estimated delivery-arrival time",
  },
};

export interface BranchSchedule {
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
  hoursLabel: string;
}

export const BRANCH_SCHEDULES: Record<BranchId, BranchSchedule> = {
  "california-ave": {
    openHour: 11,
    openMinute: 0,
    closeHour: 22,
    closeMinute: 0,
    hoursLabel: "Mon–Sun: 11:00 AM – 10:00 PM",
  },
  "panama-ln": {
    openHour: 11,
    openMinute: 0,
    closeHour: 22,
    closeMinute: 30,
    hoursLabel: "Mon–Sun: 11:00 AM – 10:30 PM",
  },
};

function getPacificParts(date: Date): {
  hour: number;
  minute: number;
  dayName: string;
} {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: KWALITY_TIMEZONE,
    hour12: false,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = fmt.formatToParts(date);
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const dayName = parts.find((p) => p.type === "weekday")?.value ?? "";
  return {
    hour: rawHour === 24 ? 0 : rawHour,
    minute,
    dayName,
  };
}

function formatMinutesAs12h(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export interface ScheduledSlotOption {
  value: string;
  label: string;
}

export function getBranchScheduleInfo(
  branchId: BranchId,
  orderType: OrderType,
  now: Date = new Date()
): {
  isOpenNow: boolean;
  hoursLabel: string;
  timingLabel: string;
  slots: ScheduledSlotOption[];
  statusMessage: string;
} {
  const sched = BRANCH_SCHEDULES[branchId] ?? BRANCH_SCHEDULES["california-ave"];
  const timing = SERVICE_TIMING[orderType];
  const { hour, minute } = getPacificParts(now);

  const nowMins = hour * 60 + minute;
  const openMins = sched.openHour * 60 + sched.openMinute;
  const closeMins = sched.closeHour * 60 + sched.closeMinute;
  const lastOrderMins = closeMins - 20;

  const isOpenNow = nowMins >= openMins && nowMins <= lastOrderMins;
  const slots: ScheduledSlotOption[] = [];

  if (isOpenNow) {
    slots.push({
      value: timing.asapLabel,
      label: timing.asapLabel,
    });
    const minFuture = nowMins + timing.maxMinutes + 15;
    const firstSlot = Math.ceil(minFuture / 30) * 30;
    for (let t = firstSlot; t <= closeMins - 15; t += 30) {
      if (t >= openMins + 15) {
        const formatted = `Today at ${formatMinutesAs12h(t)}`;
        slots.push({ value: formatted, label: formatted });
      }
    }
  } else {
    const dayPrefix = nowMins < openMins ? "Today" : "Tomorrow";
    for (let t = openMins + 30; t <= closeMins - 15; t += 30) {
      if (slots.length >= 10) break;
      const formatted = `${dayPrefix} at ${formatMinutesAs12h(t)}`;
      slots.push({ value: formatted, label: formatted });
    }
  }

  const statusMessage = isOpenNow
    ? `Open now (${sched.hoursLabel} PT) • ${timing.estimateHeading}: ${timing.rangeLabel}`
    : nowMins < openMins
    ? `Opens today at ${formatMinutesAs12h(openMins)} PT — schedule an order for later today.`
    : `Closed for today (${sched.hoursLabel} PT) — schedule an order for tomorrow.`;

  return {
    isOpenNow,
    hoursLabel: sched.hoursLabel,
    timingLabel: timing.rangeLabel,
    slots,
    statusMessage,
  };
}

export interface IceCreamFlavorOption {
  id: string;
  name: string;
  available: boolean;
  notes?: string;
}

export const ICE_CREAM_FLAVORS: IceCreamFlavorOption[] = [
  { id: "rose-pistachio", name: "Rose Pistachio", available: true },
  { id: "alphonso-mango", name: "Alphonso Mango", available: true },
  { id: "saffron-malai-kulfi", name: "Saffron Malai Kulfi", available: true },
  { id: "kesar-pista", name: "Kesar Pista", available: true },
  { id: "malai", name: "Classic Malai", available: true },
  { id: "tutti-frutti", name: "Tutti Frutti", available: true },
  { id: "chikoo", name: "Chikoo", available: true },
  { id: "rajbhog", name: "Rajbhog", available: true },
  { id: "paan", name: "Royal Paan", available: true },
  { id: "butterscotch", name: "Butterscotch", available: true },
  { id: "vanilla", name: "Madagascar Vanilla", available: true },
  { id: "chocolate", name: "Rich Chocolate", available: true },
];

export interface IceCreamFlavorRule {
  min: number;
  max: number;
  label: string;
  helperText: string;
}

const ICE_CREAM_FLAVOR_RULES: Record<string, IceCreamFlavorRule> = {
  "regular-size-1-scoop": {
    min: 1,
    max: 1,
    label: "Select Flavor (Required)",
    helperText: "Choose 1 handcrafted flavor for your single scoop.",
  },
  "regular-size-2-scoops": {
    min: 1,
    max: 2,
    label: "Select Flavors (Required)",
    helperText: "Choose 1 or 2 flavors for your double scoop.",
  },
  "pint-16oz": {
    min: 1,
    max: 1,
    label: "Select Pint Flavor (Required)",
    helperText: "Choose 1 flavor for your hand-packed 16oz pint.",
  },
  "quart-32oz": {
    min: 1,
    max: 2,
    label: "Select Quart Flavors (Required)",
    helperText: "Choose 1 or 2 flavors for your family-size 32oz quart.",
  },
};

export function getIceCreamFlavorRule(itemId: string): IceCreamFlavorRule | null {
  return ICE_CREAM_FLAVOR_RULES[itemId] ?? null;
}

export function extractValidFlavorSelection(
  variation: string | undefined,
  rule: IceCreamFlavorRule
): string[] {
  if (!variation) return [];
  const cleaned = variation.replace(/^Flavors?:\s*/i, "").trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const validSet = new Set(
    ICE_CREAM_FLAVORS.filter((f) => f.available).map((f) => f.name.toLowerCase())
  );
  const matched = parts.filter((p) => validSet.has(p.toLowerCase()));
  if (matched.length < rule.min || matched.length > rule.max) return [];
  return matched;
}

export const ALLERGEN_DISCLAIMER =
  "Kitchen Notice: Our dishes may contain milk/dairy, tree nuts (cashews, almonds, pistachios), wheat/gluten, soy, and traditional spices. A Vegetarian label does not guarantee allergen-free preparation or zero cross-contact.";
