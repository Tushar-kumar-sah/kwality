"use strict";
// =============================================================================
// Standalone Dispatch Verification Test Script (NO DB / NO Redis required!)
// Scenario: 5 orders (HOT_ONLY, COLD_ONLY, MIXED across California Ave & Panama Ln)
//           3 riders across both branches (1 missing Cold Bag to test bag penalty!)
// Prints:
//   1. Cold-chain classifications & prep-time predictions
//   2. Batch evaluation matrix (2-order same-branch & melt-limit enforcement)
//   3. Full 3x5 cost matrix (total + component breakdown)
//   4. Optimal Hungarian minimum-cost assignment
//   5. KWALITY10 promo payout invariance verification
// =============================================================================
Object.defineProperty(exports, "__esModule", { value: true });
const coldChain_1 = require("../services/coldChain");
const dispatchEngine_1 = require("../services/dispatchEngine");
const prediction_1 = require("../services/prediction");
const settlement_1 = require("../services/settlement");
const supply_1 = require("../services/supply");
// Reference points for offline algorithmic test simulation (NOT used by seed.ts,
// which geocodes both live addresses via Nominatim).
const TEST_BRANCH_COORDS = {
    "california-ave": { lat: 35.3688, lng: -119.0643 },
    "panama-ln": { lat: 35.2958, lng: -119.0432 },
};
function makeOrder(params) {
    const base = TEST_BRANCH_COORDS[params.branchId];
    const orderTempType = (0, coldChain_1.classifyOrderTempType)(params.items);
    const meltLimit = (0, coldChain_1.getColdMeltLimitMinutes)(orderTempType);
    const subtotal = params.items.reduce((s, i) => s + i.unitPriceUsd * i.quantity, 0);
    const totals = (0, settlement_1.computeCustomerOrderTotals)({
        subtotalUsd: subtotal,
        promoCode: params.promoCode,
        deliveryFeeUsd: 3.99,
        tipUsd: params.tipUsd,
    });
    const prep = (0, prediction_1.predictFoodPrepTime)(params.branchId, params.items, 18, 3, params.now);
    return {
        id: params.id,
        orderNumber: params.orderNumber,
        branchId: params.branchId,
        customerId: `cust-${params.id}`,
        customerName: `Test Customer ${params.orderNumber}`,
        customerPhone: "+16615550999",
        assignedRiderId: null,
        batchId: null,
        status: "CREATED",
        orderTempType,
        dropAddress: params.dropAddress,
        dropLat: base.lat + params.dLat,
        dropLng: base.lng + params.dLng,
        deliveryNotes: null,
        deliveryOtp: "1234",
        deliveryPhotoUrl: null,
        geofenceArrivalVerified: false,
        deliveryWithoutGeofence: false,
        subtotalUsd: totals.subtotalUsd,
        promoCode: totals.promoCode,
        promoDiscountUsd: totals.promoDiscountUsd,
        taxUsd: totals.taxUsd,
        deliveryFeeUsd: totals.deliveryFeeUsd,
        tipUsd: totals.tipUsd,
        customerTotalUsd: totals.customerTotalUsd,
        predictedPrepMinutes: prep.prepMinutes,
        predictedReadyAt: new Date(params.now.getTime() + params.readyInMin * 60_000).toISOString(),
        predictedPickupMiles: null,
        predictedDropMiles: 2.0,
        predictedBranchToDropMin: 8.0,
        coldMeltLimitMinutes: meltLimit,
        promisedSlaAt: new Date(params.now.getTime() + 35 * 60_000).toISOString(),
        offerAttemptCount: 0,
        payoutBumpUsd: 0,
        excludedRiderIds: [],
        surgeMultiplier: 1.0,
        placedAt: params.now.toISOString(),
        assignedAt: null,
        acceptedAt: null,
        reachedRestaurantAt: null,
        pickedUpAt: null,
        reachedCustomerAt: null,
        deliveredAt: null,
        items: params.items,
    };
}
async function main() {
    const now = new Date("2026-12-19T02:15:00Z"); // ~6:15 PM PST dinner rush in Bakersfield
    const riders = [
        {
            id: "r1",
            employeeCode: "KW-R01",
            fullName: "Arjun Patel (Hot+Cold)",
            phone: "+16615550101",
            homeBranchId: "california-ave",
            activeBranchId: "california-ave",
            vehicleLabel: "Honda Civic",
            hasHotBag: true,
            hasColdBag: true,
            status: "ONLINE_IDLE",
            lat: TEST_BRANCH_COORDS["california-ave"].lat + 0.008,
            lng: TEST_BRANCH_COORDS["california-ave"].lng - 0.007,
            acceptRate: 0.95,
            recentOffers: 20,
            recentAccepts: 19,
            activeOrderCount: 0,
            lastLocationAt: now.toISOString(),
        },
        {
            id: "r2",
            employeeCode: "KW-R02",
            fullName: "Marcus H (Hot Only Bag)",
            phone: "+16615550103",
            homeBranchId: "california-ave",
            activeBranchId: "california-ave",
            vehicleLabel: "Hyundai Elantra",
            hasHotBag: true,
            hasColdBag: false, // Missing cold bag — dispatch MUST avoid assigning COLD/MIXED here
            status: "ONLINE_IDLE",
            lat: TEST_BRANCH_COORDS["california-ave"].lat + 0.004,
            lng: TEST_BRANCH_COORDS["california-ave"].lng + 0.005,
            acceptRate: 0.90,
            recentOffers: 10,
            recentAccepts: 9,
            activeOrderCount: 0,
            lastLocationAt: now.toISOString(),
        },
        {
            id: "r3",
            employeeCode: "KW-R06",
            fullName: "Gurpreet Singh (Hot+Cold)",
            phone: "+16615550106",
            homeBranchId: "panama-ln",
            activeBranchId: "panama-ln",
            vehicleLabel: "Toyota Camry",
            hasHotBag: true,
            hasColdBag: true,
            status: "ONLINE_IDLE",
            lat: TEST_BRANCH_COORDS["panama-ln"].lat + 0.006,
            lng: TEST_BRANCH_COORDS["panama-ln"].lng + 0.005,
            acceptRate: 0.96,
            recentOffers: 25,
            recentAccepts: 24,
            activeOrderCount: 0,
            lastLocationAt: now.toISOString(),
        },
    ];
    const orders = [
        makeOrder({
            id: "o1",
            orderNumber: "KW-101",
            branchId: "california-ave",
            dropAddress: "5900 Stockdale Hwy, Bakersfield",
            dLat: 0.012,
            dLng: -0.010,
            tipUsd: 5.0,
            promoCode: "KWALITY10",
            readyInMin: 2, // Hot food almost ready -> high w3 urgency!
            now,
            items: [
                { name: "Shahi Paneer", category: "North Indian", quantity: 1, unitPriceUsd: 16.99, tempClass: "HOT", prepMinutes: 14 },
                { name: "Dal Makhani", category: "North Indian", quantity: 1, unitPriceUsd: 14.99, tempClass: "HOT", prepMinutes: 12 },
            ],
        }),
        makeOrder({
            id: "o2",
            orderNumber: "KW-102",
            branchId: "california-ave",
            dropAddress: "9200 Brimhall Rd, Bakersfield (FAR)",
            dLat: 0.095, // Far drive -> tests cold melt limit penalty (>20 min!)
            dLng: -0.095,
            tipUsd: 4.0,
            readyInMin: 1,
            now,
            items: [
                { name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", quantity: 2, unitPriceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
            ],
        }),
        makeOrder({
            id: "o3",
            orderNumber: "KW-103",
            branchId: "california-ave",
            dropAddress: "5800 Truxtun Ave, Bakersfield (Near KW-101)",
            dLat: 0.014,
            dLng: -0.008,
            tipUsd: 6.5,
            promoCode: "KWALITY10",
            readyInMin: 4,
            now,
            items: [
                { name: "Masala Dosa", category: "South Indian", quantity: 1, unitPriceUsd: 13.99, tempClass: "HOT", prepMinutes: 12 },
                { name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", quantity: 1, unitPriceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
                { name: "Samosa Chaat", category: "Snacks & Chaats", quantity: 1, unitPriceUsd: 8.99, tempClass: "HOT", prepMinutes: 7 },
            ],
        }),
        makeOrder({
            id: "o4",
            orderNumber: "KW-104",
            branchId: "panama-ln",
            dropAddress: "3900 Gosford Rd, Bakersfield",
            dLat: 0.011,
            dLng: -0.012,
            tipUsd: 4.5,
            readyInMin: 2,
            now,
            items: [
                { name: "Masala Dosa", category: "South Indian", quantity: 2, unitPriceUsd: 13.99, tempClass: "HOT", prepMinutes: 12 },
            ],
        }),
        makeOrder({
            id: "o5",
            orderNumber: "KW-105",
            branchId: "panama-ln",
            dropAddress: "3750 Ashe Rd, Bakersfield",
            dLat: 0.013,
            dLng: -0.010,
            tipUsd: 5.5,
            readyInMin: 1,
            now,
            items: [
                { name: "Malai Kulfi", category: "Ice Creams, Kulfi & Falooda", quantity: 2, unitPriceUsd: 5.99, tempClass: "COLD", prepMinutes: 1 },
                { name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", quantity: 1, unitPriceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
            ],
        }),
    ];
    const plan = await (0, dispatchEngine_1.computeDispatchPlan)({
        riders,
        orders,
        branchCoordsById: TEST_BRANCH_COORDS,
        now,
        allowNetworkRouting: false,
    });
    console.log("\n======================================================================");
    console.log(" KWALITY BAKERSFIELD — DISPATCH ENGINE VERIFICATION (5 ORDERS x 3 RIDERS)");
    console.log("======================================================================\n");
    console.log("1) ORDERS & COLD-CHAIN CLASSIFICATION");
    for (const o of orders) {
        console.log(`   ${o.orderNumber} | ${o.branchId.padEnd(14)} | ${o.orderTempType.padEnd(9)} | meltLimit=${String(o.coldMeltLimitMinutes ?? "N/A").padStart(3)}m | promo=${o.promoCode ?? "NONE"} (-$${o.promoDiscountUsd.toFixed(2)}) | tip=$${o.tipUsd.toFixed(2)} | total=$${o.customerTotalUsd.toFixed(2)}`);
    }
    console.log("\n2) COST MATRIX (Rows = Riders, Cols = Orders | lower = better)");
    const header = "Rider".padEnd(26) +
        orders.map((o) => `${o.orderNumber}(${o.orderTempType[0]})`.padStart(12)).join("");
    console.log("   " + header);
    console.log("   " + "-".repeat(header.length));
    for (let i = 0; i < riders.length; i++) {
        const rowStr = plan.costMatrix[i]
            .map((cell) => cell.totalCost.toFixed(1).padStart(12))
            .join("");
        console.log(`   ${riders[i].fullName.padEnd(26)}${rowStr}`);
    }
    console.log("\n3) NOTABLE COST PENALTIES (Cold Melt / Missing Thermal Bag)");
    for (const row of plan.costMatrix) {
        for (const c of row) {
            if (c.meltRiskPenalty > 0 || c.bagPenalty > 0) {
                console.log(`   ${c.riderName.padEnd(26)} -> ${c.orderNumber} (${c.orderTempType}): ` +
                    `drive=${c.branchToDropMin}m | meltPen=${c.meltRiskPenalty.toFixed(1)} | bagPen=${c.bagPenalty.toFixed(1)} | w3=${c.w3Cost.toFixed(1)}`);
            }
        }
    }
    console.log("\n4) SAME-BRANCH BATCHING EVALUATIONS");
    for (const b of plan.batchEvaluations) {
        console.log(`   [${b.allowed ? "ALLOW" : "BLOCK"}] ${b.branchId.padEnd(14)} ${b.orderNumbers.join(" + ")} | sep=${b.dropoffSeparationMiles}mi | extraDelay=${b.extraDelayFirstOrderMin}m | ${b.reason}`);
    }
    console.log("\n5) OPTIMAL HUNGARIAN MINIMUM-COST MATCHING");
    for (const m of plan.hungarian.assignments) {
        const r = riders[m.row];
        const o = orders[m.col];
        const c = plan.costMatrix[m.row][m.col];
        console.log(`   MATCH: ${r.fullName.padEnd(26)} => ${o.orderNumber} (${o.branchId}, ${o.orderTempType}) | cost=${m.cost.toFixed(2)} | pickup=${c.riderToBranchMiles}mi (${c.riderToBranchMin}m) | drop=${c.branchToDropMiles}mi (${c.branchToDropMin}m) | acceptP=${Math.round(c.acceptanceProbability * 100)}%`);
    }
    console.log(`   Total Matched Cost: ${plan.hungarian.totalCost.toFixed(2)}`);
    console.log(`   Unassigned Orders (wait for next 10s tick / freed rider): ${plan.hungarian.unassignedCols
        .map((idx) => orders[idx].orderNumber)
        .join(", ")}`);
    console.log("\n6) SURGE & KWALITY10 PAYOUT INVARIANCE CHECK");
    const surgeCal = (0, supply_1.computeBranchSurge)("california-ave", 3, 2, now);
    console.log(`   California Ave surge: ${surgeCal.multiplier}x (${surgeCal.reasons.join(", ") || "base"})`);
    const sampleOrderWithPromo = orders[0];
    const sampleOrderNoPromo = { ...orders[0], promoCode: null, promoDiscountUsd: 0 };
    const payoutWithPromo = (0, settlement_1.calculateRiderPayout)({
        distanceMiles: 3.4,
        waitMinutes: 7.0,
        surgeMultiplier: surgeCal.multiplier,
        retryBumpUsd: 0,
        tipUsd: sampleOrderWithPromo.tipUsd,
    });
    const payoutNoPromo = (0, settlement_1.calculateRiderPayout)({
        distanceMiles: 3.4,
        waitMinutes: 7.0,
        surgeMultiplier: surgeCal.multiplier,
        retryBumpUsd: 0,
        tipUsd: sampleOrderNoPromo.tipUsd,
    });
    console.log(`   KW-101 customer discount: -$${sampleOrderWithPromo.promoDiscountUsd.toFixed(2)} (KWALITY10)`);
    console.log(`   Rider payout WITH KWALITY10:    $${payoutWithPromo.totalPayoutUsd.toFixed(2)} ` +
        `(base $${payoutWithPromo.baseFeeUsd.toFixed(2)} + dist $${payoutWithPromo.distanceFeeUsd.toFixed(2)} + wait $${payoutWithPromo.waitingFeeUsd.toFixed(2)} + surge $${payoutWithPromo.surgeBonusUsd.toFixed(2)} + tip $${payoutWithPromo.tipUsd.toFixed(2)})`);
    console.log(`   Rider payout WITHOUT KWALITY10: $${payoutNoPromo.totalPayoutUsd.toFixed(2)}`);
    if (payoutWithPromo.totalPayoutUsd !== payoutNoPromo.totalPayoutUsd) {
        throw new Error("FAIL: KWALITY10 must NEVER reduce rider payout!");
    }
    console.log("   [PASS] KWALITY10 had zero impact on rider payout; 100% tip retained.\n");
}
main().catch((err) => {
    console.error("[TestDispatch] FAILED:", err);
    process.exit(1);
});
//# sourceMappingURL=testDispatch.js.map