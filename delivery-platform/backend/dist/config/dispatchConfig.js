"use strict";
// =============================================================================
// Kwality Dispatch Engine Configuration — All weights, limits & payout rules
// =============================================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.DISPATCH_CONFIG = exports.BRANCH_OPERATING_HOURS = exports.CURRENCY = exports.TIMEZONE = void 0;
exports.TIMEZONE = "America/Los_Angeles";
exports.CURRENCY = "USD";
exports.BRANCH_OPERATING_HOURS = {
    "california-ave": {
        openMinutes: 11 * 60, // 11:00 AM
        closeMinutes: 22 * 60, // 10:00 PM
        label: "11:00 AM - 10:00 PM",
    },
    "panama-ln": {
        openMinutes: 11 * 60, // 11:00 AM
        closeMinutes: 22 * 60 + 30, // 10:30 PM
        label: "11:00 AM - 10:30 PM",
    },
};
exports.DISPATCH_CONFIG = {
    // Loop & Offer settings
    dispatchIntervalMs: 10_000,
    offerTtlSeconds: 30,
    offerRetryPayoutBumpUsd: 1.5, // +$1.50 per failed/expired offer
    maxOfferRetryBumpUsd: 7.5,
    // Geofence & Location safety
    restaurantGeofenceMeters: 100,
    customerGeofenceMeters: 150,
    maxValidSpeedMph: 110, // Reject impossible GPS jumps above 110 mph
    locationPingIntervalSeconds: 5,
    locationStaleSeconds: 90,
    // Cold-chain limits
    maxColdTransitMinutes: 20, // Pickup → Dropoff max for COLD_ONLY and MIXED orders
    coldWarningThresholdMinutes: 15, // Show amber alert once melt ETA gets tight
    // Batching constraints
    batching: {
        enabled: true,
        maxOrdersPerBatch: 2,
        maxExtraDelayForFirstOrderMin: 5,
        maxDropoffSeparationMiles: 2.0,
        maxRiderActiveOrdersForBatch: 1,
    },
    // Travel speed model (Bakersfield city roads fallback when OSRM unavailable)
    avgCitySpeedMph: 26,
    rushHourSpeedFactor: 0.78, // Dinner/lunch traffic slowdown
    lateEveningSpeedFactor: 1.12, // Lighter traffic after 8:30 PM
    roadDetourFactor: 1.28, // Haversine -> approximate driving distance
    // Prediction defaults (rule-based now; swap behind interfaces for ML)
    prep: {
        packingBaseMinutes: 2,
        packingMixedExtraMinutes: 1.5, // Separate hot + cold insulated bag packing
        perOpenOrderLoadMinutes: 1.8, // Kitchen congestion multiplier
        maxKitchenLoadPenaltyMinutes: 18,
        categoryDefaults: {
            "North Indian": 15,
            "South Indian": 12,
            "Snacks & Chaats": 8,
            "Ice Creams, Kulfi & Falooda": 2,
        },
    },
    // Promos (customer total ONLY — NEVER reduces rider payout!)
    promos: {
        KWALITY10: {
            code: "KWALITY10",
            percentOff: 0.1,
            minSubtotalUsd: 25,
        },
    },
    defaultTaxRate: 0.0825, // Bakersfield / Kern County CA sales tax
    // Hungarian assignment cost weights
    // Lower score = better (rider, order) match
    weights: {
        w1RiderToBranchTime: 1.2,
        w2RiderIdleWait: 0.45, // Rider waiting at counter (cheaper than hot food cooling)
        w3FoodWaitingByType: {
            HOT_ONLY: 2.6, // Strongly penalize hot curries/dosa/naan sitting & getting cold
            COLD_ONLY: 0.05, // Ice cream safely waits in freezer until rider arrives
            MIXED: 2.8, // Stricter of hot & cold — must minimize hot food wait too
        },
        w4TotalDeliveryTime: 0.85,
        w5RejectionRisk: 14.0, // Penalty scaled by (1 - acceptanceProbability)
        // Cold-chain melt risk penalty per minute over maxColdTransitMinutes
        coldMeltOverLimitPerMin: 25.0,
        coldMeltSoftMarginMinutes: 4, // Start gentle ramp within 4 min of limit
        coldMeltNearLimitPerMin: 3.5,
        // SLA breach penalty if projected delivery misses promised_sla_at
        slaBreachPenaltyPerMin: 4.0,
        // Rider overload penalty when already carrying an active order
        riderOverloadPenalty: 6.5,
        // Strongly discourage matching a rider missing a required insulated bag
        missingThermalBagPenalty: 500.0,
        // Cost for excluded rider (already rejected/expired this order)
        infeasibleCost: 1_000_000,
        // Unassigned dummy cost when orders > riders (Hungarian handles gracefully)
        dummyOrderCost: 50_000,
    },
    // Settlement / Payout Rates (USD) — ALL configurable
    settlement: {
        baseFeeUsd: 4.0,
        perMileUsd: 1.15,
        freeWaitMinutes: 5, // Restaurant wait grace window
        waitFeePerMinuteUsd: 0.25,
        maxWaitFeeUsd: 6.0,
        // Surge / incentive multiplier caps
        minSurgeMultiplier: 1.0,
        maxSurgeMultiplier: 1.8,
        dinnerRushBonus: 0.15, // 5:00 PM - 8:30 PM PT
        lunchRushBonus: 0.08, // 11:30 AM - 1:30 PM PT
        weekendBonus: 0.1, // Fri-Sun evenings
        demandSupplyRatioStep: 0.12, // Per extra order/rider above 1.0
    },
};
//# sourceMappingURL=dispatchConfig.js.map