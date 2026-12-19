import { DISPATCH_CONFIG, type BranchId } from "../config/dispatchConfig";
import { getBakersfieldNow } from "../utils/geo";

export interface BranchSurgeInfo {
  branchId: BranchId;
  openOrders: number;
  onlineIdleRiders: number;
  demandSupplyRatio: number;
  multiplier: number;
  reasons: string[];
}

/**
 * Simple demand vs rider supply counter producing a surge/incentive multiplier
 * for Bakersfield dinner rush, lunch rush, weekends, and rider shortages.
 */
export function computeBranchSurge(
  branchId: BranchId,
  openOrders: number,
  onlineIdleRiders: number,
  at: Date = new Date()
): BranchSurgeInfo {
  const cfg = DISPATCH_CONFIG.settlement;
  const now = getBakersfieldNow(at);

  let multiplier: number = cfg.minSurgeMultiplier;
  const reasons: string[] = [];

  const ratio =
    onlineIdleRiders > 0 ? openOrders / onlineIdleRiders : openOrders > 0 ? openOrders + 1 : 0;

  if (now.minutesSinceMidnight >= 17 * 60 && now.minutesSinceMidnight <= 20 * 60 + 30) {
    multiplier += cfg.dinnerRushBonus;
    reasons.push("Dinner rush (5:00-8:30 PM PT)");
  } else if (
    now.minutesSinceMidnight >= 11 * 60 + 30 &&
    now.minutesSinceMidnight <= 13 * 60 + 30
  ) {
    multiplier += cfg.lunchRushBonus;
    reasons.push("Lunch rush (11:30 AM-1:30 PM PT)");
  }

  if (now.isWeekend && now.minutesSinceMidnight >= 16 * 60) {
    multiplier += cfg.weekendBonus;
    reasons.push("Weekend evening");
  }

  if (ratio > 1.0) {
    const extra = (ratio - 1.0) * cfg.demandSupplyRatioStep;
    multiplier += extra;
    reasons.push(`High demand/supply (${openOrders} orders / ${onlineIdleRiders} idle)`);
  }

  const clamped = Math.round(
    Math.min(cfg.maxSurgeMultiplier, Math.max(cfg.minSurgeMultiplier, multiplier)) * 100
  ) / 100;

  return {
    branchId,
    openOrders,
    onlineIdleRiders,
    demandSupplyRatio: Math.round(ratio * 100) / 100,
    multiplier: clamped,
    reasons,
  };
}
