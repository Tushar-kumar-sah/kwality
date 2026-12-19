import {
  DISPATCH_CONFIG,
  type OrderTempType,
  type TempClass,
} from "../config/dispatchConfig";
import type { OrderItemInput } from "../types/domain";

/**
 * Classifies an entire order as HOT_ONLY, COLD_ONLY, or MIXED based on its items.
 * - Any COLD + any HOT -> MIXED
 * - Any COLD only (or COLD + AMBIENT) -> COLD_ONLY
 * - Otherwise (HOT + optional AMBIENT, or AMBIENT only) -> HOT_ONLY
 */
export function classifyOrderTempType(
  items: Pick<OrderItemInput, "tempClass">[]
): OrderTempType {
  const hasHot = items.some((i) => i.tempClass === "HOT");
  const hasCold = items.some((i) => i.tempClass === "COLD");
  if (hasHot && hasCold) return "MIXED";
  if (hasCold) return "COLD_ONLY";
  return "HOT_ONLY";
}

export function getColdMeltLimitMinutes(
  orderTempType: OrderTempType
): number | null {
  if (orderTempType === "COLD_ONLY" || orderTempType === "MIXED") {
    return DISPATCH_CONFIG.maxColdTransitMinutes;
  }
  return null;
}

export interface PackingChecklistSummary {
  orderTempType: OrderTempType;
  requiresHotBag: boolean;
  requiresColdBag: boolean;
  separateBagsRequired: boolean;
  warningText: string | null;
  meltLimitMinutes: number | null;
  groups: {
    HOT: OrderItemInput[];
    COLD: OrderItemInput[];
    AMBIENT: OrderItemInput[];
  };
}

export function buildPackingSummary(
  items: OrderItemInput[],
  orderTempType?: OrderTempType
): PackingChecklistSummary {
  const resolvedType = orderTempType ?? classifyOrderTempType(items);
  const groups = {
    HOT: items.filter((i) => i.tempClass === "HOT"),
    COLD: items.filter((i) => i.tempClass === "COLD"),
    AMBIENT: items.filter((i) => i.tempClass === "AMBIENT"),
  };

  const requiresHotBag = groups.HOT.length > 0;
  const requiresColdBag = groups.COLD.length > 0;
  const separateBagsRequired = requiresHotBag && requiresColdBag;
  const meltLimitMinutes = getColdMeltLimitMinutes(resolvedType);

  let warningText: string | null = null;
  if (resolvedType === "COLD_ONLY") {
    warningText = `Cold items: keep in insulated Cold Bag & deliver within ${meltLimitMinutes} min of pickup.`;
  } else if (resolvedType === "MIXED") {
    warningText = `MIXED order: pack Hot & Cold SEPARATELY. Deliver within ${meltLimitMinutes} min of pickup to prevent melting.`;
  }

  return {
    orderTempType: resolvedType,
    requiresHotBag,
    requiresColdBag,
    separateBagsRequired,
    warningText,
    meltLimitMinutes,
    groups,
  };
}

/**
 * Computes melt-risk penalty for a proposed branch → dropoff transit duration.
 * - Zero penalty for HOT_ONLY.
 * - Soft ramp when approaching maxColdTransitMinutes.
 * - Steep penalty for every minute exceeding maxColdTransitMinutes.
 */
export function computeMeltRiskPenalty(
  orderTempType: OrderTempType,
  branchToDropMinutes: number
): number {
  const limit = getColdMeltLimitMinutes(orderTempType);
  if (limit === null) return 0;

  const { coldMeltOverLimitPerMin, coldMeltSoftMarginMinutes, coldMeltNearLimitPerMin } =
    DISPATCH_CONFIG.weights;

  const softStart = limit - coldMeltSoftMarginMinutes;
  if (branchToDropMinutes <= softStart) return 0;

  if (branchToDropMinutes <= limit) {
    return (branchToDropMinutes - softStart) * coldMeltNearLimitPerMin;
  }

  const nearBand = coldMeltSoftMarginMinutes * coldMeltNearLimitPerMin;
  const overMinutes = branchToDropMinutes - limit;
  return nearBand + overMinutes * coldMeltOverLimitPerMin;
}

export function canRiderCarryOrderTemp(
  orderTempType: OrderTempType,
  hasHotBag: boolean,
  hasColdBag: boolean
): boolean {
  if (orderTempType === "HOT_ONLY") return hasHotBag;
  if (orderTempType === "COLD_ONLY") return hasColdBag;
  return hasHotBag && hasColdBag;
}

export function defaultTempClassForCategory(category: string): TempClass {
  const norm = category.toLowerCase();
  if (
    norm.includes("ice cream") ||
    norm.includes("kulfi") ||
    norm.includes("falooda") ||
    norm.includes("lassi") ||
    norm.includes("shake")
  ) {
    return "COLD";
  }
  if (norm.includes("drink") || norm.includes("ambient") || norm.includes("snack")) {
    return "AMBIENT";
  }
  return "HOT";
}
