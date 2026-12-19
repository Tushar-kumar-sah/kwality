"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerDispatchEmitter = registerDispatchEmitter;
exports.emitOrderStatusUpdate = emitOrderStatusUpdate;
exports.getLatestDebugSnapshot = getLatestDebugSnapshot;
exports.computePairCost = computePairCost;
exports.computeDispatchPlan = computeDispatchPlan;
exports.expireStaleOffers = expireStaleOffers;
exports.acceptOffer = acceptOffer;
exports.rejectOffer = rejectOffer;
exports.runDispatchTick = runDispatchTick;
const crypto_1 = __importDefault(require("crypto"));
const dispatchConfig_1 = require("../config/dispatchConfig");
const env_1 = require("../config/env");
const pool_1 = require("../db/pool");
const redis_1 = require("../db/redis");
const geo_1 = require("../utils/geo");
const batching_1 = require("./batching");
const coldChain_1 = require("./coldChain");
const hungarian_1 = require("./hungarian");
const orderRepo_1 = require("./orderRepo");
const prediction_1 = require("./prediction");
const settlement_1 = require("./settlement");
const stateMachine_1 = require("./stateMachine");
const supply_1 = require("./supply");
let emitter = {
    emitOfferNew: () => { },
    emitOfferExpired: () => { },
    emitOrderStatus: () => { },
    emitAdminDebugUpdate: () => { },
};
function registerDispatchEmitter(next) {
    emitter = next;
}
function emitOrderStatusUpdate(order) {
    emitter.emitOrderStatus(order);
}
let latestDebugSnapshot = null;
let tickInFlight = false;
function getLatestDebugSnapshot() {
    return latestDebugSnapshot;
}
function round2(n) {
    return Math.round(n * 100) / 100;
}
/**
 * Pure cost calculation for a single (rider, order) pair.
 * Formula:
 *   cost = w1*riderToBranchTime
 *        + w2*max(0, foodReady - riderArrival)           // rider idle wait
 *        + w3(orderType)*max(0, riderArrival - foodReady)// hot food wait (~0 for cold)
 *        + w4*predictedTotalDeliveryTime
 *        + w5*(1 - acceptanceProbability)
 *        + meltRiskPenalty (cold/mixed, if branch->drop > limit)
 *        + slaBreachPenalty + overloadPenalty + bagPenalty
 */
function computePairCost(params) {
    const { rider, order, branchCoords, now, hour } = params;
    const w = dispatchConfig_1.DISPATCH_CONFIG.weights;
    const isExcluded = order.excludedRiderIds.includes(rider.id);
    const pickupLeg = params.riderToBranchMiles !== undefined && params.riderToBranchMin !== undefined
        ? { distanceMiles: params.riderToBranchMiles, durationMinutes: params.riderToBranchMin }
        : (0, prediction_1.predictTravelTimeSync)({ lat: rider.lat, lng: rider.lng }, branchCoords, hour);
    const dropLeg = params.branchToDropMiles !== undefined && params.branchToDropMin !== undefined
        ? { distanceMiles: params.branchToDropMiles, durationMinutes: params.branchToDropMin }
        : (0, prediction_1.predictTravelTimeSync)(branchCoords, { lat: order.dropLat, lng: order.dropLng }, hour);
    const foodReadyInMin = Math.max(0, (new Date(order.predictedReadyAt).getTime() - now.getTime()) / 60_000);
    // Rider idle wait vs hot food waiting on counter
    const riderIdleWaitMin = Math.max(0, foodReadyInMin - pickupLeg.durationMinutes);
    const foodWaitingMin = Math.max(0, pickupLeg.durationMinutes - foodReadyInMin);
    const totalDeliveryMin = Math.max(pickupLeg.durationMinutes, foodReadyInMin) + dropLeg.durationMinutes;
    const acceptanceProbability = (0, prediction_1.predictAcceptanceProbability)(rider, order, pickupLeg.distanceMiles);
    const w1Cost = w.w1RiderToBranchTime * pickupLeg.durationMinutes;
    const w2Cost = w.w2RiderIdleWait * riderIdleWaitMin;
    const w3Weight = w.w3FoodWaitingByType[order.orderTempType] ?? 2.0;
    const w3Cost = w3Weight * foodWaitingMin;
    const w4Cost = w.w4TotalDeliveryTime * totalDeliveryMin;
    const w5Cost = w.w5RejectionRisk * (1 - acceptanceProbability);
    const meltRiskPenalty = (0, coldChain_1.computeMeltRiskPenalty)(order.orderTempType, dropLeg.durationMinutes);
    let slaBreachPenalty = 0;
    if (order.promisedSlaAt) {
        const projectedDeliveryMs = now.getTime() + totalDeliveryMin * 60_000;
        const breachMin = (projectedDeliveryMs - new Date(order.promisedSlaAt).getTime()) / 60_000;
        if (breachMin > 0) {
            slaBreachPenalty = breachMin * w.slaBreachPenaltyPerMin;
        }
    }
    const overloadPenalty = rider.activeOrderCount > 0 ? rider.activeOrderCount * w.riderOverloadPenalty : 0;
    const hasRequiredBags = (0, coldChain_1.canRiderCarryOrderTemp)(order.orderTempType, rider.hasHotBag, rider.hasColdBag);
    const bagPenalty = hasRequiredBags ? 0 : w.missingThermalBagPenalty;
    const feasible = !isExcluded && rider.activeOrderCount < 2;
    const infeasibleReason = isExcluded
        ? "Rider previously rejected/expired this order"
        : rider.activeOrderCount >= 2
            ? "Rider already at max batch capacity"
            : undefined;
    const rawTotal = w1Cost +
        w2Cost +
        w3Cost +
        w4Cost +
        w5Cost +
        meltRiskPenalty +
        slaBreachPenalty +
        overloadPenalty +
        bagPenalty;
    return {
        riderId: rider.id,
        riderName: rider.fullName,
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderTempType: order.orderTempType,
        branchId: order.branchId,
        feasible,
        infeasibleReason,
        riderToBranchMiles: round2(pickupLeg.distanceMiles),
        riderToBranchMin: round2(pickupLeg.durationMinutes),
        branchToDropMiles: round2(dropLeg.distanceMiles),
        branchToDropMin: round2(dropLeg.durationMinutes),
        foodReadyInMin: round2(foodReadyInMin),
        riderIdleWaitMin: round2(riderIdleWaitMin),
        foodWaitingMin: round2(foodWaitingMin),
        totalDeliveryMin: round2(totalDeliveryMin),
        acceptanceProbability,
        w1Cost: round2(w1Cost),
        w2Cost: round2(w2Cost),
        w3Cost: round2(w3Cost),
        w4Cost: round2(w4Cost),
        w5Cost: round2(w5Cost),
        meltRiskPenalty: round2(meltRiskPenalty),
        slaBreachPenalty: round2(slaBreachPenalty),
        overloadPenalty: round2(overloadPenalty),
        bagPenalty: round2(bagPenalty),
        totalCost: feasible ? round2(rawTotal) : w.infeasibleCost,
    };
}
/**
 * Pure matching planner — executes cost matrix build, batching checks, and Hungarian solver.
 * Used directly by both the live dispatch engine AND src/scripts/testDispatch.ts.
 */
async function computeDispatchPlan(params) {
    const now = params.now ?? new Date();
    const { hour } = (0, geo_1.getBakersfieldNow)(now);
    const { evaluations: batchEvaluations, selectedBatches } = (0, batching_1.findEligibleBatches)(params.orders, params.branchCoordsById, hour);
    // Build cost matrix (rows = riders, cols = orders)
    const costMatrix = [];
    const numericMatrix = [];
    for (const rider of params.riders) {
        const rowBreakdowns = [];
        const rowNums = [];
        for (const order of params.orders) {
            const branchCoords = params.branchCoordsById[order.branchId];
            if (!branchCoords) {
                throw new Error(`Missing branch coordinates for ${order.branchId}`);
            }
            const pickupTravel = await (0, prediction_1.predictTravelTime)({ lat: rider.lat, lng: rider.lng }, branchCoords, hour, { allowNetwork: params.allowNetworkRouting ?? false });
            const dropTravel = await (0, prediction_1.predictTravelTime)(branchCoords, { lat: order.dropLat, lng: order.dropLng }, hour, { allowNetwork: params.allowNetworkRouting ?? false });
            const bd = computePairCost({
                rider,
                order,
                branchCoords,
                now,
                hour,
                riderToBranchMiles: pickupTravel.distanceMiles,
                riderToBranchMin: pickupTravel.durationMinutes,
                branchToDropMiles: dropTravel.distanceMiles,
                branchToDropMin: dropTravel.durationMinutes,
            });
            rowBreakdowns.push(bd);
            rowNums.push(bd.totalCost);
        }
        costMatrix.push(rowBreakdowns);
        numericMatrix.push(rowNums);
    }
    const hungarian = (0, hungarian_1.solveHungarian)(numericMatrix, {
        dummyCost: dispatchConfig_1.DISPATCH_CONFIG.weights.dummyOrderCost,
        infeasibleThreshold: dispatchConfig_1.DISPATCH_CONFIG.weights.infeasibleCost,
    });
    return {
        costMatrix,
        numericMatrix,
        batchEvaluations,
        selectedBatches,
        hungarian,
    };
}
/**
 * Checks expired Redis offer TTLs (and DB expires_at safety net),
 * excludes the rider, bumps payout, and returns the order for re-dispatch.
 */
async function expireStaleOffers() {
    const { rows: pending } = await pool_1.pool.query(`SELECT id, order_id, rider_id, expires_at
       FROM offers
      WHERE status = 'PENDING'`);
    let expiredCount = 0;
    for (const offer of pending) {
        const aliveInRedis = await (0, redis_1.isOfferTimerAlive)(String(offer.id));
        const dbExpired = new Date(offer.expires_at).getTime() <= Date.now();
        if (aliveInRedis && !dbExpired)
            continue;
        await handleOfferExpiry(String(offer.id), String(offer.order_id), String(offer.rider_id), "EXPIRED");
        expiredCount++;
    }
    return expiredCount;
}
async function handleOfferExpiry(offerId, orderId, riderId, outcome) {
    const client = await pool_1.pool.connect();
    try {
        await client.query("BEGIN");
        const offerRes = await client.query(`UPDATE offers
          SET status = $2, responded_at = NOW()
        WHERE id = $1 AND status = 'PENDING'
        RETURNING id`, [offerId, outcome]);
        if (offerRes.rowCount === 0) {
            await client.query("COMMIT");
            return;
        }
        const orderRes = await client.query(`SELECT status, payout_bump_usd FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
        const currentStatus = orderRes.rows[0]?.status;
        const targetStatus = outcome === "REJECTED" ? "OFFER_REJECTED" : "OFFER_EXPIRED";
        if (currentStatus === "ASSIGNED") {
            (0, stateMachine_1.assertOrderTransition)(currentStatus, targetStatus);
            const nextBump = Math.min(dispatchConfig_1.DISPATCH_CONFIG.maxOfferRetryBumpUsd, Number(orderRes.rows[0]?.payout_bump_usd || 0) +
                dispatchConfig_1.DISPATCH_CONFIG.offerRetryPayoutBumpUsd);
            await client.query(`UPDATE orders
            SET status = $2,
                assigned_rider_id = NULL,
                payout_bump_usd = $3,
                excluded_rider_ids = CASE
                  WHEN NOT ($4::uuid = ANY(excluded_rider_ids))
                    THEN array_append(excluded_rider_ids, $4::uuid)
                  ELSE excluded_rider_ids
                END
          WHERE id = $1`, [orderId, targetStatus, nextBump, riderId]);
        }
        // Return rider to ONLINE_IDLE if they have no active orders and update accept rate
        await client.query(`UPDATE riders
          SET status = CASE WHEN active_order_count = 0 THEN 'ONLINE_IDLE'::rider_status ELSE 'BUSY'::rider_status END,
              recent_offers = recent_offers + 1,
              accept_rate = GREATEST(0.25, (recent_accepts::float + 1) / (recent_offers::float + 2))
        WHERE id = $1`, [riderId]);
        await client.query("COMMIT");
        await (0, redis_1.clearOfferTimer)(offerId, orderId);
        emitter.emitOfferExpired(riderId, { offerId, orderId, reason: outcome });
        const updatedOrder = await (0, orderRepo_1.getOrderById)(orderId);
        if (updatedOrder)
            emitter.emitOrderStatus(updatedOrder);
    }
    catch (err) {
        await client.query("ROLLBACK");
        console.error("[Dispatch] handleOfferExpiry error:", err);
    }
    finally {
        client.release();
    }
}
async function acceptOffer(params) {
    const client = await pool_1.pool.connect();
    try {
        await client.query("BEGIN");
        const offerRes = await client.query(`SELECT * FROM offers WHERE id = $1 FOR UPDATE`, [params.offerId]);
        const offer = offerRes.rows[0];
        if (!offer) {
            await client.query("ROLLBACK");
            return { ok: false, error: "Offer not found" };
        }
        if (String(offer.rider_id) !== params.riderId) {
            await client.query("ROLLBACK");
            return { ok: false, error: "Offer does not belong to this rider" };
        }
        if (offer.status !== "PENDING") {
            await client.query("ROLLBACK");
            return { ok: false, error: `Offer is no longer active (${offer.status})` };
        }
        if (new Date(offer.expires_at).getTime() <= Date.now()) {
            await client.query("ROLLBACK");
            await handleOfferExpiry(params.offerId, String(offer.order_id), params.riderId, "EXPIRED");
            return { ok: false, error: "Offer expired" };
        }
        const orderRes = await client.query(`SELECT status FROM orders WHERE id = $1 FOR UPDATE`, [offer.order_id]);
        const ordStatus = orderRes.rows[0]?.status;
        (0, stateMachine_1.assertOrderTransition)(ordStatus, "ACCEPTED");
        await client.query(`UPDATE offers SET status = 'ACCEPTED', responded_at = NOW() WHERE id = $1`, [params.offerId]);
        await client.query(`UPDATE orders
          SET status = 'ACCEPTED',
              accepted_at = NOW(),
              assigned_rider_id = $2,
              predicted_pickup_miles = $3
        WHERE id = $1`, [offer.order_id, params.riderId, offer.pickup_miles]);
        await client.query(`UPDATE riders
          SET status = 'BUSY',
              active_order_count = active_order_count + 1,
              recent_offers = recent_offers + 1,
              recent_accepts = recent_accepts + 1,
              accept_rate = LEAST(0.99, (recent_accepts::float + 2) / (recent_offers::float + 2))
        WHERE id = $1`, [params.riderId]);
        await client.query("COMMIT");
        await (0, redis_1.clearOfferTimer)(params.offerId, String(offer.order_id));
        const updatedOrder = await (0, orderRepo_1.getOrderById)(String(offer.order_id));
        if (updatedOrder)
            emitter.emitOrderStatus(updatedOrder);
        return { ok: true, order: updatedOrder ?? undefined };
    }
    catch (err) {
        await client.query("ROLLBACK");
        return { ok: false, error: err instanceof Error ? err.message : "Accept failed" };
    }
    finally {
        client.release();
    }
}
async function rejectOffer(params) {
    const { rows } = await pool_1.pool.query(`SELECT id, order_id, rider_id, status FROM offers WHERE id = $1`, [params.offerId]);
    const offer = rows[0];
    if (!offer)
        return { ok: false, error: "Offer not found" };
    if (String(offer.rider_id) !== params.riderId) {
        return { ok: false, error: "Offer does not belong to this rider" };
    }
    if (offer.status !== "PENDING") {
        return { ok: false, error: `Offer already ${offer.status}` };
    }
    await handleOfferExpiry(params.offerId, String(offer.order_id), params.riderId, "REJECTED");
    // Immediately trigger re-dispatch so customer food doesn't sit waiting
    void runDispatchTick();
    return { ok: true };
}
/**
 * Main 10s dispatch cycle:
 * 1. Expires stale offers (>30s Redis TTL).
 * 2. Computes per-branch open status & demand/supply surge multiplier.
 * 3. Collects unassigned dispatchable orders (only for open branches) & online idle riders.
 * 4. Runs Hungarian minimum-cost matching + batching checks.
 * 5. Creates 30s Redis TTL offers & notifies riders via Socket.io.
 */
async function runDispatchTick() {
    if (tickInFlight && latestDebugSnapshot) {
        return latestDebugSnapshot;
    }
    tickInFlight = true;
    try {
        await expireStaleOffers();
        const now = new Date();
        const branches = await (0, orderRepo_1.listBranches)();
        const branchCoordsById = {};
        const branchHoursOpen = {};
        const openBranchIds = [];
        for (const b of branches) {
            branchCoordsById[b.id] = { lat: b.lat, lng: b.lng };
            const open = (0, geo_1.isBranchOpen)(b.id, now);
            branchHoursOpen[b.id] = open;
            if (open)
                openBranchIds.push(b.id);
        }
        const { rows: riderRows } = await pool_1.pool.query(`SELECT * FROM riders
        WHERE is_active = TRUE
          AND status IN ('ONLINE_IDLE', 'BUSY')
          AND active_order_count < 2
        ORDER BY employee_code ASC`);
        const allEligibleRiders = riderRows
            .map(orderRepo_1.mapRiderRow)
            // Prefer online idle riders; include BUSY (1 active order) only if eligible for batching
            .filter((r) => r.status === "ONLINE_IDLE" || (dispatchConfig_1.DISPATCH_CONFIG.batching.enabled && r.activeOrderCount < 2));
        const { rows: orderRows } = openBranchIds.length
            ? await pool_1.pool.query(`SELECT o.*,
                  c.full_name AS customer_name,
                  c.phone AS customer_phone,
                  b.name AS branch_name,
                  b.short_name AS branch_short_name,
                  b.address AS branch_address,
                  b.phone AS branch_phone,
                  b.lat AS branch_lat,
                  b.lng AS branch_lng
             FROM orders o
             JOIN customers c ON c.id = o.customer_id
             JOIN branches b ON b.id = o.branch_id
            WHERE o.status = ANY($1::order_status[])
              AND o.branch_id = ANY($2::text[])
            ORDER BY o.placed_at ASC`, [stateMachine_1.DISPATCHABLE_ORDER_STATUSES, openBranchIds])
            : { rows: [] };
        const orders = await (0, orderRepo_1.hydrateOrders)(orderRows);
        // Compute per-branch surge / supply snapshot
        const surgeByBranch = {};
        for (const b of branches) {
            const openOrdersCount = orders.filter((o) => o.branchId === b.id).length;
            const idleRidersCount = allEligibleRiders.filter((r) => r.status === "ONLINE_IDLE" &&
                (r.activeBranchId === b.id || !r.activeBranchId)).length;
            const s = (0, supply_1.computeBranchSurge)(b.id, openOrdersCount, idleRidersCount, now);
            surgeByBranch[b.id] = {
                openOrders: s.openOrders,
                onlineIdleRiders: s.onlineIdleRiders,
                demandSupplyRatio: s.demandSupplyRatio,
                multiplier: s.multiplier,
                reasons: s.reasons,
            };
        }
        const plan = await computeDispatchPlan({
            riders: allEligibleRiders,
            orders,
            branchCoordsById,
            now,
            allowNetworkRouting: false, // Keep 10s tick fast and deterministic; OSRM used for route views & creation
        });
        const assignments = [];
        const batchUuidByKey = new Map();
        for (const match of plan.hungarian.assignments) {
            const rider = allEligibleRiders[match.row];
            const order = orders[match.col];
            const breakdown = plan.costMatrix[match.row][match.col];
            if (!rider || !order || !breakdown.feasible)
                continue;
            // Avoid double-offering to a BUSY rider unless we have an allowed same-branch batch
            if (rider.activeOrderCount > 0) {
                const compatibleBatch = plan.selectedBatches.find((b) => b.orderIds.includes(order.id));
                if (!compatibleBatch)
                    continue;
            }
            const branchSurge = surgeByBranch[order.branchId]?.multiplier ?? 1.0;
            const payout = (0, settlement_1.calculateRiderPayout)({
                distanceMiles: breakdown.riderToBranchMiles + breakdown.branchToDropMiles,
                waitMinutes: breakdown.riderIdleWaitMin,
                surgeMultiplier: branchSurge,
                retryBumpUsd: order.payoutBumpUsd,
                tipUsd: order.tipUsd,
            });
            const expiresAt = new Date(Date.now() + env_1.env.offerTtlSeconds * 1000);
            const batchHit = plan.selectedBatches.find((b) => b.orderIds.includes(order.id));
            let batchId = null;
            if (batchHit) {
                const key = `${batchHit.orderIds[0]}:${batchHit.orderIds[1]}`;
                batchId = batchUuidByKey.get(key) ?? crypto_1.default.randomUUID();
                batchUuidByKey.set(key, batchId);
            }
            const client = await pool_1.pool.connect();
            let createdOfferId = null;
            try {
                await client.query("BEGIN");
                const locked = await client.query(`SELECT status FROM orders WHERE id = $1 FOR UPDATE`, [order.id]);
                const curStatus = locked.rows[0]?.status;
                if (!stateMachine_1.DISPATCHABLE_ORDER_STATUSES.includes(curStatus)) {
                    await client.query("ROLLBACK");
                    continue;
                }
                (0, stateMachine_1.assertOrderTransition)(curStatus, "ASSIGNED");
                const insOffer = await client.query(`INSERT INTO offers (
             order_id, rider_id, batch_id, attempt_number, status,
             cost_score, cost_breakdown_json, pickup_miles, drop_miles,
             estimated_payout_usd, tip_usd, payout_bump_usd, expires_at
           ) VALUES ($1,$2,$3,$4,'PENDING',$5,$6,$7,$8,$9,$10,$11,$12)
           RETURNING id`, [
                    order.id,
                    rider.id,
                    batchId,
                    order.offerAttemptCount + 1,
                    breakdown.totalCost,
                    JSON.stringify(breakdown),
                    breakdown.riderToBranchMiles,
                    breakdown.branchToDropMiles,
                    payout.totalPayoutUsd,
                    order.tipUsd,
                    order.payoutBumpUsd,
                    expiresAt.toISOString(),
                ]);
                createdOfferId = String(insOffer.rows[0].id);
                await client.query(`UPDATE orders
              SET status = 'ASSIGNED',
                  assigned_rider_id = $2,
                  assigned_at = NOW(),
                  offer_attempt_count = offer_attempt_count + 1,
                  surge_multiplier = $3,
                  predicted_pickup_miles = $4,
                  batch_id = COALESCE(batch_id, $5)
            WHERE id = $1`, [
                    order.id,
                    rider.id,
                    branchSurge,
                    breakdown.riderToBranchMiles,
                    batchId,
                ]);
                await client.query(`UPDATE riders SET status = 'OFFERED' WHERE id = $1 AND status = 'ONLINE_IDLE'`, [rider.id]);
                await client.query("COMMIT");
            }
            catch (err) {
                await client.query("ROLLBACK");
                console.error("[Dispatch] offer insert error:", err);
                continue;
            }
            finally {
                client.release();
            }
            if (createdOfferId) {
                await (0, redis_1.setOfferTimer)(createdOfferId, order.id, rider.id, env_1.env.offerTtlSeconds);
                assignments.push({
                    riderId: rider.id,
                    riderName: rider.fullName,
                    orderId: order.id,
                    orderNumber: order.orderNumber,
                    batchId,
                    totalCost: breakdown.totalCost,
                    estimatedPayoutUsd: payout.totalPayoutUsd,
                    expiresAt: expiresAt.toISOString(),
                });
                emitter.emitOfferNew(rider.id, {
                    offerId: createdOfferId,
                    orderId: order.id,
                    orderNumber: order.orderNumber,
                    branchId: order.branchId,
                    branchName: order.branchShortName || order.branchName || order.branchId,
                    orderTempType: order.orderTempType,
                    coldMeltLimitMinutes: order.coldMeltLimitMinutes,
                    itemsCount: order.items.reduce((s, i) => s + i.quantity, 0),
                    pickupMiles: breakdown.riderToBranchMiles,
                    dropMiles: breakdown.branchToDropMiles,
                    dropAddress: order.dropAddress,
                    estimatedPayoutUsd: payout.totalPayoutUsd,
                    payoutBreakdown: payout,
                    tipUsd: order.tipUsd,
                    retryBumpUsd: order.payoutBumpUsd,
                    ttlSeconds: env_1.env.offerTtlSeconds,
                    expiresAt: expiresAt.toISOString(),
                });
                const updatedOrder = await (0, orderRepo_1.getOrderById)(order.id);
                if (updatedOrder)
                    emitter.emitOrderStatus(updatedOrder);
            }
        }
        const snapshot = {
            ranAt: now.toISOString(),
            branchHoursOpen,
            surgeByBranch,
            ridersConsidered: allEligibleRiders.map((r) => ({
                id: r.id,
                name: r.fullName,
                status: r.status,
                activeBranchId: r.activeBranchId,
                acceptRate: r.acceptRate,
                activeOrderCount: r.activeOrderCount,
            })),
            ordersConsidered: orders.map((o) => ({
                id: o.id,
                orderNumber: o.orderNumber,
                branchId: o.branchId,
                orderTempType: o.orderTempType,
                status: o.status,
                coldMeltLimitMinutes: o.coldMeltLimitMinutes,
                predictedReadyAt: o.predictedReadyAt,
                offerAttemptCount: o.offerAttemptCount,
                payoutBumpUsd: o.payoutBumpUsd,
            })),
            batchEvaluations: plan.batchEvaluations,
            costMatrix: plan.costMatrix,
            assignments,
        };
        latestDebugSnapshot = snapshot;
        emitter.emitAdminDebugUpdate(snapshot);
        return snapshot;
    }
    finally {
        tickInFlight = false;
    }
}
//# sourceMappingURL=dispatchEngine.js.map