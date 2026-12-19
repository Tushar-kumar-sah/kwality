"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeBranchSurge = computeBranchSurge;
const dispatchConfig_1 = require("../config/dispatchConfig");
const geo_1 = require("../utils/geo");
/**
 * Simple demand vs rider supply counter producing a surge/incentive multiplier
 * for Bakersfield dinner rush, lunch rush, weekends, and rider shortages.
 */
function computeBranchSurge(branchId, openOrders, onlineIdleRiders, at = new Date()) {
    const cfg = dispatchConfig_1.DISPATCH_CONFIG.settlement;
    const now = (0, geo_1.getBakersfieldNow)(at);
    let multiplier = cfg.minSurgeMultiplier;
    const reasons = [];
    const ratio = onlineIdleRiders > 0 ? openOrders / onlineIdleRiders : openOrders > 0 ? openOrders + 1 : 0;
    if (now.minutesSinceMidnight >= 17 * 60 && now.minutesSinceMidnight <= 20 * 60 + 30) {
        multiplier += cfg.dinnerRushBonus;
        reasons.push("Dinner rush (5:00-8:30 PM PT)");
    }
    else if (now.minutesSinceMidnight >= 11 * 60 + 30 &&
        now.minutesSinceMidnight <= 13 * 60 + 30) {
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
    const clamped = Math.round(Math.min(cfg.maxSurgeMultiplier, Math.max(cfg.minSurgeMultiplier, multiplier)) * 100) / 100;
    return {
        branchId,
        openOrders,
        onlineIdleRiders,
        demandSupplyRatio: Math.round(ratio * 100) / 100,
        multiplier: clamped,
        reasons,
    };
}
//# sourceMappingURL=supply.js.map