import { DISPATCH_CONFIG, type BranchId } from "../config/dispatchConfig";
import { env } from "../config/env";
import type { OrderItemInput, OrderRecord, RiderRecord } from "../types/domain";
import { haversineMiles, type LatLng } from "../utils/geo";

// =============================================================================
// ML-Ready Prediction Interfaces
// Swap rule-based implementations with LightGBM/XGBoost/HTTP inference services
// later without touching the dispatch engine.
// =============================================================================

export interface PrepTimePrediction {
  prepMinutes: number;
  readyAt: Date;
  maxItemPrepMinutes: number;
  kitchenLoadMinutes: number;
  packingMinutes: number;
}

export interface TravelTimePrediction {
  distanceMiles: number;
  durationMinutes: number;
  source: "OSRM" | "HAVERSINE_FALLBACK";
}

export interface PredictionProvider {
  predictFoodPrepTime(
    branchId: BranchId,
    items: OrderItemInput[],
    hour: number,
    kitchenLoad: number,
    now?: Date
  ): PrepTimePrediction;

  predictTravelTime(
    from: LatLng,
    to: LatLng,
    hour: number,
    options?: { allowNetwork?: boolean }
  ): Promise<TravelTimePrediction>;

  predictAcceptanceProbability(
    rider: Pick<RiderRecord, "acceptRate" | "activeOrderCount">,
    order: Pick<OrderRecord, "orderTempType" | "tipUsd" | "payoutBumpUsd">,
    pickupMiles: number
  ): number;
}

function getSpeedFactorForHour(hour: number): number {
  // Lunch rush (11:30 - 13:30) or Dinner rush (17:00 - 20:30)
  if ((hour >= 11 && hour <= 13) || (hour >= 17 && hour <= 20)) {
    return DISPATCH_CONFIG.rushHourSpeedFactor;
  }
  if (hour >= 21 || hour <= 6) {
    return DISPATCH_CONFIG.lateEveningSpeedFactor;
  }
  return 1.0;
}

export function predictFoodPrepTime(
  _branchId: BranchId,
  items: OrderItemInput[],
  hour: number,
  kitchenLoad: number,
  now: Date = new Date()
): PrepTimePrediction {
  const {
    packingBaseMinutes,
    packingMixedExtraMinutes,
    perOpenOrderLoadMinutes,
    maxKitchenLoadPenaltyMinutes,
    categoryDefaults,
  } = DISPATCH_CONFIG.prep;

  if (items.length === 0) {
    const readyAt = new Date(now.getTime() + 10 * 60_000);
    return {
      prepMinutes: 10,
      readyAt,
      maxItemPrepMinutes: 8,
      kitchenLoadMinutes: 0,
      packingMinutes: packingBaseMinutes,
    };
  }

  let maxItemPrepMinutes = 1;
  let hasHot = false;
  let hasCold = false;

  for (const item of items) {
    const basePrep =
      item.prepMinutes || categoryDefaults[item.category] || 10;
    // Slight bump for high quantity of the same item (e.g. 4+ naan/dosa)
    const qtyBuffer = item.quantity > 2 ? Math.min(4, (item.quantity - 2) * 1.2) : 0;
    const itemTotal = basePrep + qtyBuffer;
    if (itemTotal > maxItemPrepMinutes) {
      maxItemPrepMinutes = itemTotal;
    }
    if (item.tempClass === "HOT") hasHot = true;
    if (item.tempClass === "COLD") hasCold = true;
  }

  const packingMinutes =
    packingBaseMinutes + (hasHot && hasCold ? packingMixedExtraMinutes : 0);

  // Rush hour magnifies kitchen queue delay slightly
  const rushMultiplier = hour >= 17 && hour <= 20 ? 1.2 : 1.0;
  const kitchenLoadMinutes = Math.min(
    maxKitchenLoadPenaltyMinutes,
    Math.max(0, kitchenLoad) * perOpenOrderLoadMinutes * rushMultiplier
  );

  // Round to nearest 0.5 min for clean operator display
  const prepMinutes =
    Math.round((maxItemPrepMinutes + packingMinutes + kitchenLoadMinutes) * 2) / 2;

  const readyAt = new Date(now.getTime() + prepMinutes * 60_000);

  return {
    prepMinutes,
    readyAt,
    maxItemPrepMinutes: Math.round(maxItemPrepMinutes * 10) / 10,
    kitchenLoadMinutes: Math.round(kitchenLoadMinutes * 10) / 10,
    packingMinutes,
  };
}

/**
 * Predicts driving distance (miles) and duration (minutes) synchronously using
 * Haversine + Bakersfield road detour factor + time-of-day speed factor.
 */
export function predictTravelTimeSync(
  from: LatLng,
  to: LatLng,
  hour: number
): TravelTimePrediction {
  const straightMiles = haversineMiles(from, to);
  const roadMiles = straightMiles * DISPATCH_CONFIG.roadDetourFactor;
  const effectiveSpeedMph =
    DISPATCH_CONFIG.avgCitySpeedMph * getSpeedFactorForHour(hour);
  // Minimum 1.5 min buffer for parking/signals on very short hops
  const durationMinutes = Math.max(
    1.5,
    (roadMiles / effectiveSpeedMph) * 60 + (roadMiles > 0.1 ? 1.0 : 0)
  );

  return {
    distanceMiles: Math.round(roadMiles * 100) / 100,
    durationMinutes: Math.round(durationMinutes * 10) / 10,
    source: "HAVERSINE_FALLBACK",
  };
}

/**
 * Attempts OSRM public/private routing API first; falls back immediately to
 * Bakersfield Haversine model on timeout or failure.
 */
export async function predictTravelTime(
  from: LatLng,
  to: LatLng,
  hour: number,
  options?: { allowNetwork?: boolean }
): Promise<TravelTimePrediction> {
  if (options?.allowNetwork === false) {
    return predictTravelTimeSync(from, to, hour);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.osrmTimeoutMs);

  try {
    const url = `${env.osrmBaseUrl}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);

    const data = (await res.json()) as {
      routes?: Array<{ distance: number; duration: number }>;
    };
    const route = data.routes?.[0];
    if (!route || typeof route.distance !== "number") {
      throw new Error("OSRM returned no route");
    }

    const distanceMiles = route.distance / 1609.344;
    const speedFactor = getSpeedFactorForHour(hour);
    // Apply traffic adjustment over free-flow OSRM duration
    const durationMinutes = Math.max(
      1.5,
      route.duration / 60 / speedFactor
    );

    return {
      distanceMiles: Math.round(distanceMiles * 100) / 100,
      durationMinutes: Math.round(durationMinutes * 10) / 10,
      source: "OSRM",
    };
  } catch {
    return predictTravelTimeSync(from, to, hour);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Estimates probability [0.15, 0.98] that a rider accepts a given order offer.
 * Inputs: recent accept rate, pickup distance, tip/retry bump attractiveness, and load.
 */
export function predictAcceptanceProbability(
  rider: Pick<RiderRecord, "acceptRate" | "activeOrderCount">,
  order: Pick<OrderRecord, "orderTempType" | "tipUsd" | "payoutBumpUsd">,
  pickupMiles: number
): number {
  let prob = Math.max(0.25, Math.min(0.98, rider.acceptRate));

  // Long unpaid pickup legs lower acceptance likelihood
  if (pickupMiles > 2.0) {
    prob -= (pickupMiles - 2.0) * 0.07;
  }
  // Better tips and retry bumps improve acceptance
  if (order.tipUsd >= 5) prob += 0.05;
  if (order.payoutBumpUsd > 0) prob += Math.min(0.12, order.payoutBumpUsd * 0.03);
  // Busy riders slightly less likely to accept a stacked order
  if (rider.activeOrderCount > 0) prob -= 0.08;
  // Mixed orders require extra care (slight friction)
  if (order.orderTempType === "MIXED") prob -= 0.02;

  return Math.round(Math.max(0.15, Math.min(0.98, prob)) * 1000) / 1000;
}

export const ruleBasedPredictionProvider: PredictionProvider = {
  predictFoodPrepTime,
  predictTravelTime,
  predictAcceptanceProbability,
};
