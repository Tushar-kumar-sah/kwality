"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateBatchPair = evaluateBatchPair;
exports.findEligibleBatches = findEligibleBatches;
const dispatchConfig_1 = require("../config/dispatchConfig");
const coldChain_1 = require("./coldChain");
const prediction_1 = require("./prediction");
/**
 * Evaluates whether two orders from the SAME branch can be bundled together.
 *
 * Rules:
 * 1. Must share the exact same pickup branch (California Ave OR Panama Lane).
 * 2. Drop-offs must be within maxDropoffSeparationMiles (default 2.0 mi).
 * 3. Extra delay caused by detouring must stay <= maxExtraDelayForFirstOrderMin (default 5 min).
 * 4. If EITHER order is COLD_ONLY or MIXED, neither order may exceed its cold melt limit (default 20 min).
 */
function evaluateBatchPair(a, b, branchCoords, hour) {
    const { maxDropoffSeparationMiles, maxExtraDelayForFirstOrderMin } = dispatchConfig_1.DISPATCH_CONFIG.batching;
    const baseResult = {
        branchId: a.branchId,
        orderIds: [a.id, b.id],
        orderNumbers: [a.orderNumber, b.orderNumber],
        firstDropOrderId: a.id,
        secondDropOrderId: b.id,
        dropoffSeparationMiles: 999,
        extraDelayFirstOrderMin: 999,
        order1TransitMin: 999,
        order2TransitMin: 999,
        allowed: false,
        reason: "",
    };
    if (a.branchId !== b.branchId) {
        return { ...baseResult, reason: "Different pickup branches" };
    }
    const dropSep = (0, prediction_1.predictTravelTimeSync)({ lat: a.dropLat, lng: a.dropLng }, { lat: b.dropLat, lng: b.dropLng }, hour);
    if (dropSep.distanceMiles > maxDropoffSeparationMiles) {
        return {
            ...baseResult,
            dropoffSeparationMiles: dropSep.distanceMiles,
            reason: `Drop-offs too far apart (${dropSep.distanceMiles} mi > ${maxDropoffSeparationMiles} mi)`,
        };
    }
    const directA = (0, prediction_1.predictTravelTimeSync)(branchCoords, { lat: a.dropLat, lng: a.dropLng }, hour);
    const directB = (0, prediction_1.predictTravelTimeSync)(branchCoords, { lat: b.dropLat, lng: b.dropLng }, hour);
    // Test both delivery sequences: A -> B vs B -> A
    // Choose the sequence that protects cold/mixed items best and minimizes extra delay.
    const aIsCold = a.orderTempType !== "HOT_ONLY";
    const bIsCold = b.orderTempType !== "HOT_ONLY";
    const evaluateSequence = (first, second, directFirstMin, directSecondMin) => {
        const legBetweenMin = dropSep.durationMinutes;
        const handoverStopMin = 2.0; // Parking + handover at first drop-off
        const firstTransitMin = directFirstMin;
        const secondTransitMin = directFirstMin + handoverStopMin + legBetweenMin;
        const extraDelaySecondMin = Math.max(0, secondTransitMin - directSecondMin);
        const firstLimit = (0, coldChain_1.getColdMeltLimitMinutes)(first.orderTempType);
        const secondLimit = (0, coldChain_1.getColdMeltLimitMinutes)(second.orderTempType);
        const coldOk = (firstLimit === null || firstTransitMin <= firstLimit) &&
            (secondLimit === null || secondTransitMin <= secondLimit);
        return {
            first,
            second,
            firstTransitMin: Math.round(firstTransitMin * 10) / 10,
            secondTransitMin: Math.round(secondTransitMin * 10) / 10,
            extraDelayMin: Math.round(extraDelaySecondMin * 10) / 10,
            coldOk,
        };
    };
    const seqAB = evaluateSequence(a, b, directA.durationMinutes, directB.durationMinutes);
    const seqBA = evaluateSequence(b, a, directB.durationMinutes, directA.durationMinutes);
    // Prefer sequences that satisfy cold-chain limits, then prioritize cold/mixed first
    const candidates = [seqAB, seqBA].sort((x, y) => {
        if (x.coldOk !== y.coldOk)
            return x.coldOk ? -1 : 1;
        const xFirstCold = x.first.orderTempType !== "HOT_ONLY" ? 0 : 1;
        const yFirstCold = y.first.orderTempType !== "HOT_ONLY" ? 0 : 1;
        if (xFirstCold !== yFirstCold)
            return xFirstCold - yFirstCold;
        return x.extraDelayMin - y.extraDelayMin;
    });
    const best = candidates[0];
    if (!best.coldOk && (aIsCold || bIsCold)) {
        return {
            ...baseResult,
            firstDropOrderId: best.first.id,
            secondDropOrderId: best.second.id,
            dropoffSeparationMiles: dropSep.distanceMiles,
            extraDelayFirstOrderMin: best.extraDelayMin,
            order1TransitMin: best.firstTransitMin,
            order2TransitMin: best.secondTransitMin,
            reason: `Cold-chain melt limit exceeded (limit ${dispatchConfig_1.DISPATCH_CONFIG.maxColdTransitMinutes} min; transit ${best.firstTransitMin} / ${best.secondTransitMin} min)`,
        };
    }
    if (best.extraDelayMin > maxExtraDelayForFirstOrderMin) {
        return {
            ...baseResult,
            firstDropOrderId: best.first.id,
            secondDropOrderId: best.second.id,
            dropoffSeparationMiles: dropSep.distanceMiles,
            extraDelayFirstOrderMin: best.extraDelayMin,
            order1TransitMin: best.firstTransitMin,
            order2TransitMin: best.secondTransitMin,
            reason: `Batch adds ${best.extraDelayMin} min delay (> ${maxExtraDelayForFirstOrderMin} min threshold)`,
        };
    }
    return {
        branchId: a.branchId,
        orderIds: [a.id, b.id],
        orderNumbers: [a.orderNumber, b.orderNumber],
        firstDropOrderId: best.first.id,
        secondDropOrderId: best.second.id,
        dropoffSeparationMiles: dropSep.distanceMiles,
        extraDelayFirstOrderMin: best.extraDelayMin,
        order1TransitMin: best.firstTransitMin,
        order2TransitMin: best.secondTransitMin,
        allowed: true,
        reason: aIsCold || bIsCold
            ? `Safe cold-chain batch (${best.first.orderNumber} first; max transit ${Math.max(best.firstTransitMin, best.secondTransitMin)} min)`
            : `Safe hot batch (+${best.extraDelayMin} min extra delay)`,
    };
}
/**
 * Evaluates all same-branch order pairs and returns every evaluation plus
 * disjoint recommended 2-order batches.
 */
function findEligibleBatches(orders, branchCoordsById, hour) {
    if (!dispatchConfig_1.DISPATCH_CONFIG.batching.enabled || orders.length < 2) {
        return { evaluations: [], selectedBatches: [] };
    }
    const evaluations = [];
    for (let i = 0; i < orders.length; i++) {
        for (let j = i + 1; j < orders.length; j++) {
            const a = orders[i];
            const b = orders[j];
            if (a.branchId !== b.branchId)
                continue;
            const coords = branchCoordsById[a.branchId];
            if (!coords)
                continue;
            evaluations.push(evaluateBatchPair(a, b, coords, hour));
        }
    }
    // Greedily select non-overlapping allowed batches with smallest extra delay
    const sortedAllowed = evaluations
        .filter((e) => e.allowed)
        .sort((x, y) => x.extraDelayFirstOrderMin - y.extraDelayFirstOrderMin);
    const used = new Set();
    const selectedBatches = [];
    for (const cand of sortedAllowed) {
        if (used.has(cand.orderIds[0]) || used.has(cand.orderIds[1]))
            continue;
        selectedBatches.push(cand);
        used.add(cand.orderIds[0]);
        used.add(cand.orderIds[1]);
    }
    return { evaluations, selectedBatches };
}
//# sourceMappingURL=batching.js.map