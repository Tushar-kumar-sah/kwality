import { DISPATCH_CONFIG } from "../config/dispatchConfig";
import { pool } from "../db/pool";
import type { PayoutBreakdown } from "../types/domain";

function roundUsd(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Calculates rider payout from immutable order parameters.
 *
 * CRITICAL BUSINESS RULE:
 * Promo code KWALITY10 (10% off orders over $25) reduces CUSTOMER TOTAL ONLY.
 * It is NOT an input to this function and NEVER reduces rider payout.
 * 100% of customer tip goes directly to the rider.
 */
export function calculateRiderPayout(params: {
  distanceMiles: number;
  waitMinutes: number;
  surgeMultiplier: number;
  retryBumpUsd: number;
  tipUsd: number;
  incentiveBonusUsd?: number;
}): PayoutBreakdown {
  const cfg = DISPATCH_CONFIG.settlement;

  const distanceMiles = Math.max(0, Math.round(params.distanceMiles * 100) / 100);
  const waitMinutes = Math.max(0, Math.round(params.waitMinutes * 10) / 10);
  const surgeMultiplier = Math.max(1, params.surgeMultiplier || 1);

  const baseFeeUsd = cfg.baseFeeUsd;
  const distanceFeeUsd = roundUsd(distanceMiles * cfg.perMileUsd);

  const billableWaitMin = Math.max(0, waitMinutes - cfg.freeWaitMinutes);
  const waitingFeeUsd = roundUsd(
    Math.min(cfg.maxWaitFeeUsd, billableWaitMin * cfg.waitFeePerMinuteUsd)
  );

  // Surge multiplies base + distance fee only (not tip or wait fee)
  const coreSubtotal = baseFeeUsd + distanceFeeUsd;
  const surgeBonusUsd = roundUsd(coreSubtotal * (surgeMultiplier - 1));
  const incentiveBonusUsd = roundUsd(Math.max(0, params.incentiveBonusUsd || 0));
  const retryBumpUsd = roundUsd(Math.max(0, params.retryBumpUsd || 0));
  const tipUsd = roundUsd(Math.max(0, params.tipUsd || 0));

  const totalPayoutUsd = roundUsd(
    baseFeeUsd +
      distanceFeeUsd +
      waitingFeeUsd +
      surgeBonusUsd +
      incentiveBonusUsd +
      retryBumpUsd +
      tipUsd
  );

  return {
    baseFeeUsd,
    distanceFeeUsd,
    waitingFeeUsd,
    surgeBonusUsd,
    incentiveBonusUsd,
    retryBumpUsd,
    tipUsd,
    surgeMultiplier,
    distanceMiles,
    waitMinutes,
    totalPayoutUsd,
  };
}

/**
 * Customer promo helper (e.g., KWALITY10 = 10% off subtotal >= $25).
 * Affects customer total ONLY.
 */
export function computeCustomerOrderTotals(params: {
  subtotalUsd: number;
  promoCode?: string | null;
  deliveryFeeUsd?: number;
  tipUsd?: number;
}): {
  subtotalUsd: number;
  promoCode: string | null;
  promoDiscountUsd: number;
  taxUsd: number;
  deliveryFeeUsd: number;
  tipUsd: number;
  customerTotalUsd: number;
} {
  const subtotalUsd = roundUsd(Math.max(0, params.subtotalUsd));
  const normalizedCode = params.promoCode?.trim().toUpperCase() || null;

  let promoCode: string | null = null;
  let promoDiscountUsd = 0;

  if (normalizedCode === DISPATCH_CONFIG.promos.KWALITY10.code) {
    const rule = DISPATCH_CONFIG.promos.KWALITY10;
    if (subtotalUsd >= rule.minSubtotalUsd) {
      promoCode = rule.code;
      promoDiscountUsd = roundUsd(subtotalUsd * rule.percentOff);
    }
  }

  const discountedSubtotal = Math.max(0, subtotalUsd - promoDiscountUsd);
  const taxUsd = roundUsd(discountedSubtotal * DISPATCH_CONFIG.defaultTaxRate);
  const deliveryFeeUsd = roundUsd(params.deliveryFeeUsd ?? 3.99);
  const tipUsd = roundUsd(Math.max(0, params.tipUsd ?? 0));
  const customerTotalUsd = roundUsd(
    discountedSubtotal + taxUsd + deliveryFeeUsd + tipUsd
  );

  return {
    subtotalUsd,
    promoCode,
    promoDiscountUsd,
    taxUsd,
    deliveryFeeUsd,
    tipUsd,
    customerTotalUsd,
  };
}

/**
 * Persists an immutable earnings row when an order transitions to DELIVERED.
 * Idempotent via ON CONFLICT (order_id) DO NOTHING.
 */
export async function settleDeliveredOrder(orderId: string): Promise<PayoutBreakdown> {
  const { rows } = await pool.query(
    `SELECT o.id, o.branch_id, o.assigned_rider_id, o.predicted_pickup_miles,
            o.predicted_drop_miles, o.reached_restaurant_at, o.picked_up_at,
            o.surge_multiplier, o.payout_bump_usd, o.tip_usd
       FROM orders o
      WHERE o.id = $1`,
    [orderId]
  );

  const ord = rows[0];
  if (!ord || !ord.assigned_rider_id) {
    throw new Error(`Order ${orderId} cannot be settled without assigned rider`);
  }

  // Look up active flat per-order incentives for this branch
  const incRes = await pool.query(
    `SELECT COALESCE(SUM(amount_usd), 0) AS flat_bonus
       FROM incentives
      WHERE is_active = TRUE
        AND bonus_type = 'PER_ORDER_FLAT'
        AND (branch_id IS NULL OR branch_id = $1)
        AND NOW() BETWEEN starts_at AND ends_at`,
    [ord.branch_id]
  );
  const incentiveBonusUsd = Number(incRes.rows[0]?.flat_bonus || 0);

  let waitMinutes = 0;
  if (ord.reached_restaurant_at && ord.picked_up_at) {
    const ms =
      new Date(ord.picked_up_at).getTime() -
      new Date(ord.reached_restaurant_at).getTime();
    waitMinutes = Math.max(0, ms / 60_000);
  }

  const totalDistanceMiles =
    Number(ord.predicted_pickup_miles || 0) + Number(ord.predicted_drop_miles || 0);

  const breakdown = calculateRiderPayout({
    distanceMiles: totalDistanceMiles,
    waitMinutes,
    surgeMultiplier: Number(ord.surge_multiplier || 1),
    retryBumpUsd: Number(ord.payout_bump_usd || 0),
    tipUsd: Number(ord.tip_usd || 0),
    incentiveBonusUsd,
  });

  await pool.query(
    `INSERT INTO earnings (
       rider_id, order_id, branch_id, distance_miles, wait_minutes,
       base_fee_usd, distance_fee_usd, waiting_fee_usd, surge_bonus_usd,
       incentive_bonus_usd, retry_bump_usd, tip_usd, total_payout_usd, surge_multiplier
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (order_id) DO NOTHING`,
    [
      ord.assigned_rider_id,
      ord.id,
      ord.branch_id,
      breakdown.distanceMiles,
      breakdown.waitMinutes,
      breakdown.baseFeeUsd,
      breakdown.distanceFeeUsd,
      breakdown.waitingFeeUsd,
      breakdown.surgeBonusUsd,
      breakdown.incentiveBonusUsd,
      breakdown.retryBumpUsd,
      breakdown.tipUsd,
      breakdown.totalPayoutUsd,
      breakdown.surgeMultiplier,
    ]
  );

  return breakdown;
}
